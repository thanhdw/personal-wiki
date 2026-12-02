import { and, eq, inArray, notInArray, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { articleEntries, articles, articleTags, entries, entryReviews, reviewRuns, salaryPoints, subjects, tags } from "@/db/schema";
import type { ArticleBundle, ReviewedEntryInput, SalaryPointInput } from "./article-bundle-schema";

export type ArticleImportStats = {
  articlesUpserted: number;
  articlesDeleted: number;
  entriesLinked: number;
  salaryPoints: number;
  salaryPointsDeleted: number;
  entriesReviewed: number;
};

type ImportOptions = { dryRun: boolean; articleFile: string };

type SubjectEntry = { id: number };

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

class DryRunRollback extends Error {}

/**
 * Replaces all articles, salary points and reviews of one subject in one transaction.
 * Flow: find subject → resolve hashes → delete articles missing from the file → upsert by slug → relink entries and tags
 *   → replace salary points → replace reviews under one new review run.
 * Rule: every hash must name an entry of that subject, otherwise nothing is written.
 * Note: a salary point without a year is stored without one; queries fall back to its entry's year.
 */
export async function importArticles(db: Db, bundle: ArticleBundle, options: ImportOptions): Promise<ArticleImportStats> {
  let stats: ArticleImportStats | undefined;
  try {
    await db.transaction(async (tx) => {
      stats = await writeArticles(tx, bundle, options.articleFile);
      if (options.dryRun) throw new DryRunRollback();
    });
  } catch (error) {
    if (!(error instanceof DryRunRollback)) throw error;
  }
  return stats!;
}

async function writeArticles(tx: Tx, bundle: ArticleBundle, articleFile: string): Promise<ArticleImportStats> {
  const [subject] = await tx.select({ id: subjects.id }).from(subjects).where(eq(subjects.slug, bundle.subject));
  if (!subject) throw new Error(`Unknown subject: ${bundle.subject}`);

  const points = bundle.salary_points ?? [];
  const reviewed = bundle.reviewed ?? [];
  const entryByHash = await findSubjectEntries(tx, subject.id, [
    ...bundle.articles.flatMap((a) => a.entries),
    ...points.map((p) => p.entry),
    ...reviewed.map((r) => r.entry),
  ]);
  for (const article of bundle.articles) {
    const unknown = article.entries.find((hash) => !entryByHash.has(hash));
    if (unknown) throw new Error(`Unknown entry hash in article ${article.slug}: ${unknown}`);
  }
  const unknownPoint = points.find((p) => !entryByHash.has(p.entry));
  if (unknownPoint) throw new Error(`Unknown entry hash in salary point: ${unknownPoint.entry}`);
  const unknownReview = reviewed.find((r) => !entryByHash.has(r.entry));
  if (unknownReview) throw new Error(`Unknown entry hash in reviewed: ${unknownReview.entry}`);

  const keptSlugs = bundle.articles.map((a) => a.slug);
  const deleted = await tx
    .delete(articles)
    .where(and(eq(articles.subjectId, subject.id), keptSlugs.length > 0 ? notInArray(articles.slug, keptSlugs) : undefined))
    .returning({ id: articles.id });

  let entriesLinked = 0;
  for (const article of bundle.articles) {
    const values = {
      subjectId: subject.id,
      section: article.section,
      slug: article.slug,
      title: article.title,
      summary: article.summary,
      bodyMd: article.body_md,
      periodFrom: article.period_from,
      periodTo: article.period_to,
    };
    const [row] = await tx
      .insert(articles)
      .values(values)
      .onConflictDoUpdate({ target: articles.slug, set: { ...values, updatedAt: sql`now()` } })
      .returning({ id: articles.id });
    await tx.delete(articleEntries).where(eq(articleEntries.articleId, row.id));
    await tx.insert(articleEntries).values(
      article.entries.map((hash, position) => ({ articleId: row.id, entryId: entryByHash.get(hash)!.id, position })),
    );
    await replaceArticleTags(tx, row.id, article.tags ?? []);
    entriesLinked += article.entries.length;
  }
  const salaryPointsDeleted = await replaceSalaryPoints(tx, subject.id, points, entryByHash);
  const citedHashes = [...bundle.articles.flatMap((a) => a.entries), ...points.map((p) => p.entry)];
  const entriesReviewed = await replaceReviews(tx, { subjectId: subject.id, articleFile, citedHashes, reviewed, entryByHash });
  return {
    articlesUpserted: bundle.articles.length,
    articlesDeleted: deleted.length,
    entriesLinked,
    salaryPoints: points.length,
    salaryPointsDeleted,
    entriesReviewed,
  };
}

async function replaceArticleTags(tx: Tx, articleId: number, names: string[]): Promise<void> {
  await tx.delete(articleTags).where(eq(articleTags.articleId, articleId));
  const unique = [...new Set(names)];
  if (unique.length === 0) return;
  await tx.insert(tags).values(unique.map((name) => ({ name }))).onConflictDoNothing({ target: tags.name });
  const tagRows = await tx.select({ id: tags.id }).from(tags).where(inArray(tags.name, unique));
  await tx.insert(articleTags).values(tagRows.map((tag) => ({ articleId, tagId: tag.id })));
}

async function replaceSalaryPoints(
  tx: Tx,
  subjectId: number,
  points: SalaryPointInput[],
  entryByHash: Map<string, SubjectEntry>,
): Promise<number> {
  const subjectEntryIds = tx.select({ id: entries.id }).from(entries).where(eq(entries.subjectId, subjectId));
  const deleted = await tx.delete(salaryPoints).where(inArray(salaryPoints.entryId, subjectEntryIds)).returning({ id: salaryPoints.id });
  if (points.length > 0) {
    await tx.insert(salaryPoints).values(points.map((p) => ({
      entryId: entryByHash.get(p.entry)!.id,
      amountMin: p.amount_min,
      amountMax: p.amount_max,
      currency: p.currency,
      unit: p.unit,
      gross: p.gross,
      role: p.role,
      level: p.level,
      yearsExperience: p.years_experience,
      year: p.year,
    })));
  }
  return deleted.length;
}

type ReviewInput = {
  subjectId: number;
  articleFile: string;
  citedHashes: string[];
  reviewed: ReviewedEntryInput[];
  entryByHash: Map<string, SubjectEntry>;
};

/**
 * Records which entries this file reviewed, replacing the subject's earlier reviews.
 * Why: review state comes from the file alone, so rebuilding the database from the files gives the same state.
 * Rule: entries behind an article or a salary point are cited; an entry both cited and listed in `reviewed` counts as cited.
 */
async function replaceReviews(tx: Tx, input: ReviewInput): Promise<number> {
  await tx.delete(reviewRuns).where(eq(reviewRuns.subjectId, input.subjectId));
  const outcomeByHash = new Map<string, "cited" | ReviewedEntryInput["outcome"]>();
  for (const r of input.reviewed) outcomeByHash.set(r.entry, r.outcome);
  for (const hash of input.citedHashes) outcomeByHash.set(hash, "cited");
  const [run] = await tx.insert(reviewRuns).values({ subjectId: input.subjectId, articleFile: input.articleFile }).returning({ id: reviewRuns.id });
  if (outcomeByHash.size > 0) {
    await tx.insert(entryReviews).values(
      [...outcomeByHash].map(([hash, outcome]) => ({ entryId: input.entryByHash.get(hash)!.id, reviewRunId: run.id, outcome })),
    );
  }
  return outcomeByHash.size;
}

async function findSubjectEntries(tx: Tx, subjectId: number, hashes: string[]): Promise<Map<string, SubjectEntry>> {
  const unique = [...new Set(hashes)];
  if (unique.length === 0) return new Map();
  const rows = await tx
    .select({ id: entries.id, hash: entries.contentHash })
    .from(entries)
    .where(and(eq(entries.subjectId, subjectId), inArray(entries.contentHash, unique)));
  return new Map(rows.map((r) => [r.hash, { id: r.id }]));
}
