import { createDb } from "@/db/client";

export const testConnection = createDb(process.env.TEST_DATABASE_URL!);
export const testDb = testConnection.db;
const sql = testConnection.sql;

export async function resetDatabase(): Promise<void> {
  await sql`TRUNCATE curated.entry_reviews, curated.review_runs, curated.salary_points, curated.article_tags, curated.article_entries, curated.articles,
    raw.entry_tags, raw.entries, raw.source_page_periods, raw.import_runs, raw.sources,
    dim.tags, dim.subject_aliases, dim.subjects, dim.domains RESTART IDENTITY CASCADE`;
}

/** Counts rows of a schema-qualified table, e.g. "raw.entries". */
export async function countRows(table: string): Promise<number> {
  const [row] = await sql`SELECT count(*)::int AS n FROM ${sql(table)}`;
  return row.n;
}

export async function entrySubjectSlugs(): Promise<string[]> {
  const rows = await sql`SELECT DISTINCT s.slug FROM raw.entries e JOIN dim.subjects s ON s.id = e.subject_id ORDER BY s.slug`;
  return rows.map((r) => r.slug as string);
}

export async function firstEntry(): Promise<{ originalText: string }> {
  const [row] = await sql`SELECT original_text FROM raw.entries ORDER BY id LIMIT 1`;
  return { originalText: row.original_text };
}

export async function closeTestDb(): Promise<void> {
  await sql.end();
}
