import { type SQL, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { highlightSnippet, type SnippetSegment } from "@/lib/highlight";

export type SearchFilters = { domain?: string; section?: string; year?: number; subjectType?: string };

export type SearchHit = {
  entryId: number;
  subjectSlug: string;
  subjectName: string;
  section: string;
  periodYear: number | null;
  batchLabel: string;
  snippet: SnippetSegment[];
};

export type SubjectMatch = { slug: string; name: string; type: string; entryCount: number };

const NAME_SIMILARITY = 0.3;
const WORD_SIMILARITY = 0.6;

/** Subjects whose name or alias is close to the query, or appears inside it. */
const matchingSubjectIds = (q: SQL) => sql`
  SELECT n.subject_id, max(greatest(similarity(n.norm, ${q}), word_similarity(n.norm, ${q}))) AS score
  FROM (
    SELECT id AS subject_id, immutable_unaccent(lower(name)) AS norm FROM dim.subjects
    UNION ALL
    SELECT subject_id, immutable_unaccent(lower(alias)) FROM dim.subject_aliases
  ) n
  WHERE similarity(n.norm, ${q}) > ${NAME_SIMILARITY} OR word_similarity(n.norm, ${q}) > ${WORD_SIMILARITY}
  GROUP BY n.subject_id`;

export async function searchSubjects(db: Db, q: string, limit = 10): Promise<SubjectMatch[]> {
  const query = q.trim();
  if (!query) return [];
  const rows = await db.execute<{ slug: string; name: string; type: string; entry_count: number }>(sql`
    WITH q AS (SELECT immutable_unaccent(lower(${query})) AS v),
    m AS (${matchingSubjectIds(sql`(SELECT v FROM q)`)})
    SELECT s.slug, s.name, s.type, (SELECT count(*)::int FROM raw.entries e WHERE e.subject_id = s.id) AS entry_count
    FROM m JOIN dim.subjects s ON s.id = m.subject_id
    ORDER BY m.score DESC, s.name
    LIMIT ${limit}`);
  return rows.map((r) => ({ slug: r.slug, name: r.name, type: r.type, entryCount: r.entry_count }));
}

export const ENTRY_SEARCH_LIMIT = 50;

export type PageWindow = { limit: number; offset: number };

/**
 * Finds entries by full text or by a subject named in the query.
 * Rule: entries of a subject named in the query come first, then by text rank, then the most recent.
 */
export async function searchEntries(
  db: Db,
  q: string,
  filters: SearchFilters,
  { limit, offset }: PageWindow = { limit: ENTRY_SEARCH_LIMIT, offset: 0 },
): Promise<SearchHit[]> {
  const query = q.trim();
  if (!query) return [];
  const rows = await db.execute<{
    id: number; slug: string; name: string; section: string; period_year: number | null; batch_label: string; text: string;
  }>(sql`
    WITH q AS (SELECT immutable_unaccent(lower(${query})) AS v, plainto_tsquery('simple', immutable_unaccent(lower(${query}))) AS ts),
    m AS (${matchingSubjectIds(sql`(SELECT v FROM q)`)})
    SELECT e.id, s.slug, s.name, e.section, e.period_year, e.batch_label, e.original_text AS text
    FROM raw.entries e
    JOIN dim.subjects s ON s.id = e.subject_id
    JOIN dim.domains d ON d.id = s.domain_id
    CROSS JOIN q
    WHERE (e.search_vector @@ q.ts OR e.subject_id IN (SELECT subject_id FROM m))
      ${filters.domain ? sql`AND d.slug = ${filters.domain}` : sql``}
      ${filters.section ? sql`AND e.section = ${filters.section}` : sql``}
      ${filters.year ? sql`AND e.period_year = ${filters.year}` : sql``}
      ${filters.subjectType ? sql`AND s.type = ${filters.subjectType}` : sql``}
    ORDER BY (e.subject_id IN (SELECT subject_id FROM m)) DESC, ts_rank(e.search_vector, q.ts) DESC,
      e.period_year DESC NULLS LAST, e.page_from DESC NULLS LAST, e.id
    LIMIT ${limit} OFFSET ${offset}`);
  return rows.map((r) => ({
    entryId: r.id,
    subjectSlug: r.slug,
    subjectName: r.name,
    section: r.section,
    periodYear: r.period_year,
    batchLabel: r.batch_label,
    snippet: highlightSnippet(r.text, query),
  }));
}
