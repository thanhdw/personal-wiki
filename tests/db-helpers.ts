import { createDb } from "@/db/client";

export const testConnection = createDb(process.env.TEST_DATABASE_URL!);
export const testDb = testConnection.db;
const sql = testConnection.sql;

export async function resetDatabase(): Promise<void> {
  await sql`TRUNCATE salary_points, article_entries, articles, entry_tags, tags, entries, source_page_periods, subject_aliases, subjects, domains, import_runs, sources RESTART IDENTITY CASCADE`;
}

export async function countRows(table: string): Promise<number> {
  const [row] = await sql`SELECT count(*)::int AS n FROM ${sql(table)}`;
  return row.n;
}

export async function entrySubjectSlugs(): Promise<string[]> {
  const rows = await sql`SELECT DISTINCT s.slug FROM entries e JOIN subjects s ON s.id = e.subject_id ORDER BY s.slug`;
  return rows.map((r) => r.slug as string);
}

export async function firstEntry(): Promise<{ originalText: string; editedText: string | null }> {
  const [row] = await sql`SELECT original_text, edited_text FROM entries ORDER BY id LIMIT 1`;
  return { originalText: row.original_text, editedText: row.edited_text };
}

export async function closeTestDb(): Promise<void> {
  await sql.end();
}
