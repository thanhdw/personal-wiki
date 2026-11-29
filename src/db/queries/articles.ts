import { and, asc, count, eq, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { articleEntries, articles, entries, salaryPoints, subjects } from "@/db/schema";
import type { SubjectEntry } from "./browse";

export type ArticleSummary = {
  slug: string;
  section: string;
  title: string;
  summary: string;
  periodFrom: number | null;
  periodTo: number | null;
  entryCount: number;
};

export type ArticleDetail = Omit<ArticleSummary, "entryCount"> & {
  bodyMd: string;
  subject: { slug: string; name: string };
  entries: SubjectEntry[];
  salaryPoints: SalaryPoint[];
};

export type SalaryPoint = {
  id: number;
  amountMin: number;
  amountMax: number | null;
  currency: string;
  unit: string;
  gross: boolean | null;
  role: string | null;
  level: string | null;
  yearsExperience: number | null;
  year: number | null;
};

const salaryFields = {
  id: salaryPoints.id,
  amountMin: salaryPoints.amountMin,
  amountMax: salaryPoints.amountMax,
  currency: salaryPoints.currency,
  unit: salaryPoints.unit,
  gross: salaryPoints.gross,
  role: salaryPoints.role,
  level: salaryPoints.level,
  yearsExperience: salaryPoints.yearsExperience,
  // Why: a point the post did not date follows its entry's year, also after the entry is re-imported.
  year: sql<number | null>`coalesce(${salaryPoints.year}, ${entries.periodYear})`.as("year"),
};

const salaryOrder = [
  sql`coalesce(${salaryPoints.year}, ${entries.periodYear}) DESC NULLS LAST`,
  asc(salaryPoints.currency),
  asc(salaryPoints.unit),
  asc(salaryPoints.amountMin),
];

const summaryFields = {
  slug: articles.slug,
  section: articles.section,
  title: articles.title,
  summary: articles.summary,
  periodFrom: articles.periodFrom,
  periodTo: articles.periodTo,
};

/** Articles of a subject, the most recent period first. */
export async function listSubjectArticles(db: Db, subjectSlug: string): Promise<ArticleSummary[]> {
  return db
    .select({ ...summaryFields, entryCount: count(articleEntries.entryId) })
    .from(articles)
    .innerJoin(subjects, eq(subjects.id, articles.subjectId))
    .leftJoin(articleEntries, eq(articleEntries.articleId, articles.id))
    .where(eq(subjects.slug, subjectSlug))
    .groupBy(articles.id)
    .orderBy(sql`${articles.periodTo} DESC NULLS LAST`, asc(articles.title));
}

export async function getArticle(db: Db, slug: string): Promise<ArticleDetail | null> {
  const [article] = await db
    .select({ id: articles.id, ...summaryFields, bodyMd: articles.bodyMd, subjectSlug: subjects.slug, subjectName: subjects.name })
    .from(articles)
    .innerJoin(subjects, eq(subjects.id, articles.subjectId))
    .where(eq(articles.slug, slug));
  if (!article) return null;
  const [entryRows, pointRows] = await Promise.all([db
    .select({
      id: entries.id,
      section: entries.section,
      kind: entries.kind,
      batchLabel: entries.batchLabel,
      periodYear: entries.periodYear,
      location: entries.location,
      originalText: entries.originalText,
      editedText: entries.editedText,
    })
    .from(articleEntries)
    .innerJoin(entries, eq(entries.id, articleEntries.entryId))
    .where(eq(articleEntries.articleId, article.id))
    .orderBy(asc(articleEntries.position)),
  db
    .select(salaryFields)
    .from(articleEntries)
    .innerJoin(salaryPoints, eq(salaryPoints.entryId, articleEntries.entryId))
    .innerJoin(entries, eq(entries.id, salaryPoints.entryId))
    .where(eq(articleEntries.articleId, article.id))
    .orderBy(...salaryOrder)]);
  return {
    slug: article.slug,
    section: article.section,
    title: article.title,
    summary: article.summary,
    periodFrom: article.periodFrom,
    periodTo: article.periodTo,
    bodyMd: article.bodyMd,
    subject: { slug: article.subjectSlug, name: article.subjectName },
    entries: entryRows,
    salaryPoints: pointRows,
  };
}

/** Monthly VND salary points of a subject, for its chart; other currencies and units stay in the article tables. */
export async function listSubjectMonthlyVndSalaries(db: Db, subjectSlug: string): Promise<SalaryPoint[]> {
  return db
    .select(salaryFields)
    .from(salaryPoints)
    .innerJoin(entries, eq(entries.id, salaryPoints.entryId))
    .innerJoin(subjects, eq(subjects.id, entries.subjectId))
    .where(and(eq(subjects.slug, subjectSlug), eq(salaryPoints.currency, "VND"), eq(salaryPoints.unit, "month")))
    .orderBy(...salaryOrder);
}
