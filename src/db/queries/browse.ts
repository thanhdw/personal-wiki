import { and, asc, count, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Db } from "@/db/client";
import { domains, entries, importRuns, subjectAliases, subjects } from "@/db/schema";

export type DomainSummary = { slug: string; name: string; parentSlug: string | null; subjectCount: number };
export type SubjectSummary = { slug: string; name: string; type: string; status: string; entryCount: number };
export type SubjectEntry = {
  id: number;
  section: string;
  kind: string;
  batchLabel: string;
  periodYear: number | null;
  location: string | null;
  originalText: string;
  editedText: string | null;
};
export type SubjectDetail = {
  slug: string;
  name: string;
  type: string;
  status: string;
  aliases: string[];
  domain: { slug: string; name: string };
  entries: SubjectEntry[];
};
export type LatestEntry = SubjectEntry & { subjectSlug: string; subjectName: string };

const entryFields = {
  id: entries.id,
  section: entries.section,
  kind: entries.kind,
  batchLabel: entries.batchLabel,
  periodYear: entries.periodYear,
  location: entries.location,
  originalText: entries.originalText,
  editedText: entries.editedText,
};

export async function listDomains(db: Db): Promise<DomainSummary[]> {
  const parent = alias(domains, "parent");
  return db
    .select({ slug: domains.slug, name: domains.name, parentSlug: parent.slug, subjectCount: count(subjects.id) })
    .from(domains)
    .leftJoin(parent, eq(parent.id, domains.parentId))
    .leftJoin(subjects, eq(subjects.domainId, domains.id))
    .groupBy(domains.id, parent.slug)
    .orderBy(asc(domains.sort));
}

export async function listSubjects(db: Db, domainSlug: string, sort: "entries" | "name"): Promise<SubjectSummary[]> {
  const entryCount = count(entries.id);
  return db
    .select({ slug: subjects.slug, name: subjects.name, type: subjects.type, status: subjects.status, entryCount })
    .from(subjects)
    .innerJoin(domains, eq(domains.id, subjects.domainId))
    .leftJoin(entries, eq(entries.subjectId, subjects.id))
    .where(eq(domains.slug, domainSlug))
    .groupBy(subjects.id)
    .orderBy(...(sort === "entries" ? [desc(entryCount), asc(subjects.name)] : [asc(subjects.name)]));
}

export async function getSubject(db: Db, slug: string): Promise<SubjectDetail | null> {
  const [subject] = await db
    .select({
      id: subjects.id, slug: subjects.slug, name: subjects.name, type: subjects.type, status: subjects.status,
      domainSlug: domains.slug, domainName: domains.name,
    })
    .from(subjects)
    .innerJoin(domains, eq(domains.id, subjects.domainId))
    .where(eq(subjects.slug, slug));
  if (!subject) return null;
  const [aliasRows, entryRows] = await Promise.all([
    db.select({ alias: subjectAliases.alias }).from(subjectAliases).where(eq(subjectAliases.subjectId, subject.id)),
    db.select(entryFields).from(entries).where(eq(entries.subjectId, subject.id))
      .orderBy(sql`${entries.pageFrom} DESC NULLS LAST`, asc(entries.id)),
  ]);
  return {
    slug: subject.slug,
    name: subject.name,
    type: subject.type,
    status: subject.status,
    aliases: aliasRows.map((a) => a.alias),
    domain: { slug: subject.domainSlug, name: subject.domainName },
    entries: entryRows,
  };
}

export async function latestEntries(db: Db, limit = 20): Promise<LatestEntry[]> {
  return db
    .select({ ...entryFields, subjectSlug: subjects.slug, subjectName: subjects.name })
    .from(entries)
    .innerJoin(subjects, eq(subjects.id, entries.subjectId))
    .orderBy(sql`${entries.pageFrom} DESC NULLS LAST`, desc(entries.id))
    .limit(limit);
}

export async function listYears(db: Db): Promise<number[]> {
  const rows = await db
    .selectDistinct({ year: entries.periodYear })
    .from(entries)
    .where(sql`${entries.periodYear} IS NOT NULL`)
    .orderBy(desc(entries.periodYear));
  return rows.map((r) => r.year!);
}

export type RelatedSubject = { slug: string; name: string; entryCount: number };

/** Subjects to read next. Rule: same domain, known name, at least one entry, most entries first. */
export async function relatedSubjects(db: Db, slug: string, limit = 5): Promise<RelatedSubject[]> {
  const currentDomain = db.select({ domainId: subjects.domainId }).from(subjects).where(eq(subjects.slug, slug));
  const entryCount = count(entries.id);
  return db
    .select({ slug: subjects.slug, name: subjects.name, entryCount })
    .from(subjects)
    .innerJoin(entries, eq(entries.subjectId, subjects.id))
    .where(and(inArray(subjects.domainId, currentDomain), ne(subjects.slug, slug), eq(subjects.status, "known")))
    .groupBy(subjects.id)
    .orderBy(desc(entryCount), asc(subjects.name))
    .limit(limit);
}

export type ImportRunSummary = { id: number; bundleFile: string; startedAt: Date; stats: Record<string, number> | null };

export async function listImportRuns(db: Db, limit = 50): Promise<ImportRunSummary[]> {
  return db
    .select({ id: importRuns.id, bundleFile: importRuns.bundleFile, startedAt: importRuns.startedAt, stats: importRuns.stats })
    .from(importRuns)
    .orderBy(desc(importRuns.startedAt), desc(importRuns.id))
    .limit(limit);
}
