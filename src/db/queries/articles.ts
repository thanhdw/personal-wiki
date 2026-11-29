import { asc, count, eq, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { articleEntries, articles, entries, subjects } from "@/db/schema";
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
};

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
  const entryRows = await db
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
    .orderBy(asc(articleEntries.position));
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
  };
}
