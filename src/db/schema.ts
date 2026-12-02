import { boolean, index, integer, jsonb, numeric, pgSchema, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

const id = () => integer().primaryKey().generatedAlwaysAsIdentity();
const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();

/** Groupings shared by every layer: domains, subjects, tags. */
export const dim = pgSchema("dim");
/** Raw layer: imported text, append-only, never edited. */
export const raw = pgSchema("raw");
/** Curated layer: articles and facts written over raw entries, with lineage back to them. */
export const curated = pgSchema("curated");

export const domains = dim.table("domains", {
  id: id(),
  parentId: integer(),
  slug: text().notNull().unique(),
  name: text().notNull(),
  sort: integer().notNull().default(0),
});

export const subjects = dim.table("subjects", {
  id: id(),
  domainId: integer().notNull().references(() => domains.id),
  type: text().notNull(),
  slug: text().notNull().unique(),
  name: text().notNull(),
  summary: text(),
  status: text().notNull().default("known"),
}, (t) => [index("subjects_domain_id_idx").on(t.domainId)]);

export const subjectAliases = dim.table("subject_aliases", {
  id: id(),
  subjectId: integer().notNull().references(() => subjects.id, { onDelete: "cascade" }),
  alias: text().notNull().unique(),
  source: text().notNull().default("import"),
}, (t) => [index("subject_aliases_subject_id_idx").on(t.subjectId)]);

export const tags = dim.table("tags", {
  id: id(),
  name: text().notNull().unique(),
});

export const sources = raw.table("sources", {
  id: id(),
  key: text().notNull().unique(),
  kind: text().notNull(),
  title: text().notNull(),
  url: text(),
  rawRef: text(),
  meta: jsonb().$type<Record<string, unknown>>(),
  createdAt: createdAt(),
});

export const importRuns = raw.table("import_runs", {
  id: id(),
  bundleFile: text().notNull(),
  startedAt: createdAt(),
  stats: jsonb().$type<Record<string, number>>(),
});

export const entries = raw.table("entries", {
  id: id(),
  subjectId: integer().notNull().references(() => subjects.id),
  sourceId: integer().notNull().references(() => sources.id),
  section: text().notNull(),
  kind: text().notNull(),
  originalText: text().notNull(),
  batchLabel: text().notNull(),
  pageFrom: integer(),
  pageTo: integer(),
  periodYear: integer(),
  location: text(),
  contentHash: text().notNull(),
  createdAt: createdAt(),
  updatedAt: createdAt(),
}, (t) => [
  uniqueIndex("entries_content_hash_idx").on(t.contentHash),
  index("entries_subject_id_idx").on(t.subjectId),
  index("entries_source_id_idx").on(t.sourceId),
]);

export const entryTags = raw.table("entry_tags", {
  entryId: integer().notNull().references(() => entries.id, { onDelete: "cascade" }),
  tagId: integer().notNull().references(() => tags.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.entryId, t.tagId] })]);

export const sourcePagePeriods = raw.table("source_page_periods", {
  id: id(),
  sourceId: integer().notNull().references(() => sources.id, { onDelete: "cascade" }),
  pageFrom: integer().notNull(),
  pageTo: integer().notNull(),
  year: integer().notNull(),
  month: integer().notNull(),
});

export const articles = curated.table("articles", {
  id: id(),
  subjectId: integer().notNull().references(() => subjects.id, { onDelete: "cascade" }),
  section: text().notNull(),
  slug: text().notNull().unique(),
  title: text().notNull(),
  summary: text().notNull(),
  bodyMd: text().notNull(),
  periodFrom: integer(),
  periodTo: integer(),
  createdAt: createdAt(),
  updatedAt: createdAt(),
}, (t) => [index("articles_subject_id_idx").on(t.subjectId)]);

export const articleEntries = curated.table("article_entries", {
  articleId: integer().notNull().references(() => articles.id, { onDelete: "cascade" }),
  entryId: integer().notNull().references(() => entries.id, { onDelete: "cascade" }),
  position: integer().notNull(),
}, (t) => [primaryKey({ columns: [t.articleId, t.entryId] }), index("article_entries_entry_id_idx").on(t.entryId)]);

export const articleTags = curated.table("article_tags", {
  articleId: integer().notNull().references(() => articles.id, { onDelete: "cascade" }),
  tagId: integer().notNull().references(() => tags.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.articleId, t.tagId] }), index("article_tags_tag_id_idx").on(t.tagId)]);

export const salaryPoints = curated.table("salary_points", {
  id: id(),
  entryId: integer().notNull().references(() => entries.id, { onDelete: "cascade" }),
  amountMin: numeric({ mode: "number" }).notNull(),
  amountMax: numeric({ mode: "number" }),
  currency: text().notNull(),
  unit: text().notNull(),
  gross: boolean(),
  role: text(),
  level: text(),
  yearsExperience: numeric({ mode: "number" }),
  year: integer(),
}, (t) => [index("salary_points_entry_id_idx").on(t.entryId)]);

/** One import of a subject's article file; the entries it reviewed hang off it. */
export const reviewRuns = curated.table("review_runs", {
  id: id(),
  subjectId: integer().notNull().references(() => subjects.id, { onDelete: "cascade" }),
  articleFile: text().notNull(),
  createdAt: createdAt(),
}, (t) => [index("review_runs_subject_id_idx").on(t.subjectId)]);

export const reviewOutcomes = ["cited", "skipped", "duplicate"] as const;

/** Rule: an entry with no row here has not been reviewed yet. */
export const entryReviews = curated.table("entry_reviews", {
  entryId: integer().notNull().references(() => entries.id, { onDelete: "cascade" }),
  reviewRunId: integer().notNull().references(() => reviewRuns.id, { onDelete: "cascade" }),
  outcome: text({ enum: reviewOutcomes }).notNull(),
}, (t) => [primaryKey({ columns: [t.entryId, t.reviewRunId] }), index("entry_reviews_review_run_id_idx").on(t.reviewRunId)]);
