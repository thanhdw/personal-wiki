import { and, eq, inArray, notInArray, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { articleEntries, articles, entries, subjects } from "@/db/schema";
import type { ArticleBundle } from "./article-bundle-schema";

export type ArticleImportStats = { articlesUpserted: number; articlesDeleted: number; entriesLinked: number };

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

class DryRunRollback extends Error {}

/**
 * Replaces all articles of one subject in one transaction.
 * Flow: find subject → resolve entry hashes → delete articles missing from the file → upsert by slug → relink entries in order.
 * Rule: every hash must name an entry of that subject, otherwise nothing is written.
 */
export async function importArticles(db: Db, bundle: ArticleBundle, options: { dryRun: boolean }): Promise<ArticleImportStats> {
  let stats: ArticleImportStats | undefined;
  try {
    await db.transaction(async (tx) => {
      stats = await writeArticles(tx, bundle);
      if (options.dryRun) throw new DryRunRollback();
    });
  } catch (error) {
    if (!(error instanceof DryRunRollback)) throw error;
  }
  return stats!;
}

async function writeArticles(tx: Tx, bundle: ArticleBundle): Promise<ArticleImportStats> {
  const [subject] = await tx.select({ id: subjects.id }).from(subjects).where(eq(subjects.slug, bundle.subject));
  if (!subject) throw new Error(`Unknown subject: ${bundle.subject}`);

  const entryIdByHash = await findSubjectEntryIds(tx, subject.id, bundle.articles.flatMap((a) => a.entries));
  for (const article of bundle.articles) {
    const unknown = article.entries.find((hash) => !entryIdByHash.has(hash));
    if (unknown) throw new Error(`Unknown entry hash in article ${article.slug}: ${unknown}`);
  }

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
      article.entries.map((hash, position) => ({ articleId: row.id, entryId: entryIdByHash.get(hash)!, position })),
    );
    entriesLinked += article.entries.length;
  }
  return { articlesUpserted: bundle.articles.length, articlesDeleted: deleted.length, entriesLinked };
}

async function findSubjectEntryIds(tx: Tx, subjectId: number, hashes: string[]): Promise<Map<string, number>> {
  const unique = [...new Set(hashes)];
  if (unique.length === 0) return new Map();
  const rows = await tx
    .select({ id: entries.id, hash: entries.contentHash })
    .from(entries)
    .where(and(eq(entries.subjectId, subjectId), inArray(entries.contentHash, unique)));
  return new Map(rows.map((r) => [r.hash, r.id]));
}
