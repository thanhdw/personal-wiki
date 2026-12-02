import { and, asc, count, desc, eq, max, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { entries, entryReviews, subjects } from "@/db/schema";

export type PendingSubject = { slug: string; name: string; pendingCount: number; latestYear: number | null };
export type PendingEntry = {
  hash: string;
  section: string;
  batchLabel: string;
  pageFrom: number | null;
  periodYear: number | null;
  originalText: string;
};

/** Rule: an entry is pending until some review run has a row for it. */
const isPending = sql`NOT EXISTS (SELECT 1 FROM ${entryReviews} WHERE ${entryReviews.entryId} = ${entries.id})`;

/** Subjects that still have unreviewed entries, the most pending first. */
export async function listPendingSubjects(db: Db): Promise<PendingSubject[]> {
  const pendingCount = count(entries.id);
  return db
    .select({ slug: subjects.slug, name: subjects.name, pendingCount, latestYear: max(entries.periodYear) })
    .from(entries)
    .innerJoin(subjects, eq(subjects.id, entries.subjectId))
    .where(isPending)
    .groupBy(subjects.id)
    .orderBy(desc(pendingCount), asc(subjects.slug));
}

/** Unreviewed entries of one subject, oldest page first, as input for its next cleaning. */
export async function listPendingEntries(db: Db, subjectSlug: string): Promise<PendingEntry[]> {
  return db
    .select({
      hash: entries.contentHash,
      section: entries.section,
      batchLabel: entries.batchLabel,
      pageFrom: entries.pageFrom,
      periodYear: entries.periodYear,
      originalText: entries.originalText,
    })
    .from(entries)
    .innerJoin(subjects, eq(subjects.id, entries.subjectId))
    .where(and(eq(subjects.slug, subjectSlug), isPending))
    .orderBy(sql`${entries.pageFrom} ASC NULLS LAST`, asc(entries.id));
}

export async function countPendingEntries(db: Db, subjectSlug: string): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(entries)
    .innerJoin(subjects, eq(subjects.id, entries.subjectId))
    .where(and(eq(subjects.slug, subjectSlug), isPending));
  return row.n;
}
