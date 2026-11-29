import { boolean, index, integer, jsonb, numeric, pgTable, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

const id = () => integer().primaryKey().generatedAlwaysAsIdentity();
const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();

export const sources = pgTable("sources", {
  id: id(),
  key: text().notNull().unique(),
  kind: text().notNull(),
  title: text().notNull(),
  url: text(),
  rawRef: text(),
  meta: jsonb().$type<Record<string, unknown>>(),
  createdAt: createdAt(),
});

export const domains = pgTable("domains", {
  id: id(),
  parentId: integer(),
  slug: text().notNull().unique(),
  name: text().notNull(),
  sort: integer().notNull().default(0),
});

export const subjects = pgTable("subjects", {
  id: id(),
  domainId: integer().notNull().references(() => domains.id),
  type: text().notNull(),
  slug: text().notNull().unique(),
  name: text().notNull(),
  summary: text(),
  status: text().notNull().default("known"),
}, (t) => [index("subjects_domain_id_idx").on(t.domainId)]);

export const subjectAliases = pgTable("subject_aliases", {
  id: id(),
  subjectId: integer().notNull().references(() => subjects.id, { onDelete: "cascade" }),
  alias: text().notNull().unique(),
  source: text().notNull().default("import"),
}, (t) => [index("subject_aliases_subject_id_idx").on(t.subjectId)]);

export const importRuns = pgTable("import_runs", {
  id: id(),
  bundleFile: text().notNull(),
  startedAt: createdAt(),
  stats: jsonb().$type<Record<string, number>>(),
});

export const entries = pgTable("entries", {
  id: id(),
  subjectId: integer().notNull().references(() => subjects.id),
  sourceId: integer().notNull().references(() => sources.id),
  section: text().notNull(),
  kind: text().notNull(),
  originalText: text().notNull(),
  editedText: text(),
  editNote: text(),
  batchLabel: text().notNull(),
  pageFrom: integer(),
  pageTo: integer(),
  periodYear: integer(),
  location: text(),
  contentHash: text().notNull(),
  status: text().notNull().default("raw"),
  createdAt: createdAt(),
  updatedAt: createdAt(),
}, (t) => [
  uniqueIndex("entries_content_hash_idx").on(t.contentHash),
  index("entries_subject_id_idx").on(t.subjectId),
  index("entries_source_id_idx").on(t.sourceId),
]);

export const tags = pgTable("tags", {
  id: id(),
  name: text().notNull().unique(),
});

export const entryTags = pgTable("entry_tags", {
  entryId: integer().notNull().references(() => entries.id, { onDelete: "cascade" }),
  tagId: integer().notNull().references(() => tags.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.entryId, t.tagId] })]);

export const sourcePagePeriods = pgTable("source_page_periods", {
  id: id(),
  sourceId: integer().notNull().references(() => sources.id, { onDelete: "cascade" }),
  pageFrom: integer().notNull(),
  pageTo: integer().notNull(),
  year: integer().notNull(),
  month: integer().notNull(),
});

export const articles = pgTable("articles", {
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

export const articleEntries = pgTable("article_entries", {
  articleId: integer().notNull().references(() => articles.id, { onDelete: "cascade" }),
  entryId: integer().notNull().references(() => entries.id, { onDelete: "cascade" }),
  position: integer().notNull(),
}, (t) => [primaryKey({ columns: [t.articleId, t.entryId] }), index("article_entries_entry_id_idx").on(t.entryId)]);

export const salaryPoints = pgTable("salary_points", {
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
