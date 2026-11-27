import { and, eq, inArray, notInArray, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { domains, entries, entryTags, importRuns, sourcePagePeriods, sources, subjectAliases, subjects, tags } from "@/db/schema";
import type { Bundle } from "./bundle-schema";
import { contentHash } from "./hash";

export type ImportStats = {
  entriesInserted: number;
  entriesUpdated: number;
  subjectsUpserted: number;
  subjectsDeleted: number;
};

type ImportOptions = { dryRun: boolean; bundleFile: string };
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

const BATCH_SIZE = 500;

class DryRunRollback extends Error {}

/**
 * Upserts a bundle into the database in one transaction.
 * Flow: source → domains → subjects + aliases → page periods → entries by content hash → tags → drop empty subjects.
 * Rule: original_text is only written on insert; dry run rolls back and still returns the stats.
 */
export async function importBundle(db: Db, bundle: Bundle, options: ImportOptions): Promise<ImportStats> {
  let stats: ImportStats | undefined;
  try {
    await db.transaction(async (tx) => {
      stats = await writeBundle(tx, bundle);
      if (options.dryRun) throw new DryRunRollback();
      await tx.insert(importRuns).values({ bundleFile: options.bundleFile, stats });
    });
  } catch (error) {
    if (!(error instanceof DryRunRollback)) throw error;
  }
  return stats!;
}

async function writeBundle(tx: Tx, bundle: Bundle): Promise<ImportStats> {
  const sourceId = await upsertSource(tx, bundle.source);
  const domainIds = await upsertDomains(tx, bundle.domains);
  const subjectIds = await upsertSubjects(tx, bundle.subjects, domainIds);

  await tx.delete(sourcePagePeriods).where(eq(sourcePagePeriods.sourceId, sourceId));
  if (bundle.page_periods.length) {
    await tx.insert(sourcePagePeriods).values(bundle.page_periods.map((p) => ({
      sourceId, pageFrom: p.page_from, pageTo: p.page_to, year: p.year, month: p.month,
    })));
  }

  const { inserted, updated, tagsByEntryId } = await upsertEntries(tx, bundle, sourceId, subjectIds);
  await linkTags(tx, tagsByEntryId);

  const deleted = await tx.delete(subjects)
    .where(and(
      notInArray(subjects.slug, bundle.subjects.map((s) => s.slug)),
      sql`NOT EXISTS (SELECT 1 FROM ${entries} WHERE ${entries.subjectId} = ${subjects.id})`,
    ))
    .returning({ id: subjects.id });

  return { entriesInserted: inserted, entriesUpdated: updated, subjectsUpserted: subjectIds.size, subjectsDeleted: deleted.length };
}

async function upsertSource(tx: Tx, source: Bundle["source"]): Promise<number> {
  const values = { key: source.key, kind: source.kind, title: source.title, url: source.url, rawRef: source.raw_ref };
  const [row] = await tx.insert(sources).values(values)
    .onConflictDoUpdate({ target: sources.key, set: { kind: values.kind, title: values.title, url: values.url, rawRef: values.rawRef } })
    .returning({ id: sources.id });
  return row.id;
}

async function upsertDomains(tx: Tx, bundleDomains: Bundle["domains"]): Promise<Map<string, number>> {
  const ids = new Map<string, number>();
  for (const [index, domain] of bundleDomains.entries()) {
    const [row] = await tx.insert(domains).values({ slug: domain.slug, name: domain.name, sort: index })
      .onConflictDoUpdate({ target: domains.slug, set: { name: domain.name, sort: index } })
      .returning({ id: domains.id });
    ids.set(domain.slug, row.id);
  }
  for (const domain of bundleDomains) {
    const parentId = domain.parent ? ids.get(domain.parent) ?? null : null;
    await tx.update(domains).set({ parentId }).where(eq(domains.slug, domain.slug));
  }
  return ids;
}

async function upsertSubjects(tx: Tx, bundleSubjects: Bundle["subjects"], domainIds: Map<string, number>): Promise<Map<string, number>> {
  const ids = new Map<string, number>();
  for (const subject of bundleSubjects) {
    const domainId = domainIds.get(subject.domain);
    if (domainId === undefined) throw new Error(`Subject ${subject.slug} points to unknown domain ${subject.domain}`);
    const values = { slug: subject.slug, name: subject.name, type: subject.type, status: subject.status, domainId };
    const [row] = await tx.insert(subjects).values(values)
      .onConflictDoUpdate({ target: subjects.slug, set: { name: values.name, type: values.type, status: values.status, domainId } })
      .returning({ id: subjects.id });
    ids.set(subject.slug, row.id);
    if (subject.aliases.length) {
      await tx.insert(subjectAliases)
        .values(subject.aliases.map((alias) => ({ subjectId: row.id, alias })))
        .onConflictDoUpdate({ target: subjectAliases.alias, set: { subjectId: row.id } });
    }
  }
  return ids;
}

async function upsertEntries(tx: Tx, bundle: Bundle, sourceId: number, subjectIds: Map<string, number>) {
  let inserted = 0;
  let updated = 0;
  const tagsByEntryId = new Map<number, string[]>();
  const hashes = entryHashes(bundle);
  for (let start = 0; start < bundle.entries.length; start += BATCH_SIZE) {
    const batch = bundle.entries.slice(start, start + BATCH_SIZE);
    const rows = batch.map((entry, i) => {
      const subjectId = subjectIds.get(entry.subject);
      if (subjectId === undefined) throw new Error(`Entry points to unknown subject ${entry.subject}`);
      return {
        subjectId,
        sourceId,
        section: entry.section,
        kind: entry.kind,
        originalText: entry.original_text,
        editedText: entry.edited_text,
        editNote: entry.edit_note,
        batchLabel: entry.batch_label,
        pageFrom: entry.page_from,
        pageTo: entry.page_to,
        periodYear: entry.period_year,
        location: entry.location,
        contentHash: hashes[start + i],
      };
    });
    const result = await tx.insert(entries).values(rows)
      .onConflictDoUpdate({
        target: entries.contentHash,
        set: {
          subjectId: sql`excluded.subject_id`,
          kind: sql`excluded.kind`,
          editedText: sql`coalesce(excluded.edited_text, ${entries.editedText})`,
          editNote: sql`coalesce(excluded.edit_note, ${entries.editNote})`,
          periodYear: sql`coalesce(excluded.period_year, ${entries.periodYear})`,
          location: sql`coalesce(excluded.location, ${entries.location})`,
          updatedAt: sql`now()`,
        },
      })
      .returning({ id: entries.id, inserted: sql<boolean>`(xmax = 0)` });
    result.forEach((row, i) => {
      if (row.inserted) inserted++;
      else updated++;
      if (batch[i].tags.length) tagsByEntryId.set(row.id, batch[i].tags);
    });
  }
  return { inserted, updated, tagsByEntryId };
}

/** Rule: the same block copied under two subjects gets the subject in its hash, so both rows survive. */
function entryHashes(bundle: Bundle): string[] {
  const base = bundle.entries.map((e) => contentHash(bundle.source.key, e.section, e.batch_label, e.original_text));
  const counts = new Map<string, number>();
  base.forEach((hash) => counts.set(hash, (counts.get(hash) ?? 0) + 1));
  return base.map((hash, i) => (counts.get(hash)! > 1 ? contentHash(hash, bundle.entries[i].subject, "", "") : hash));
}

async function linkTags(tx: Tx, tagsByEntryId: Map<number, string[]>): Promise<void> {
  const names = [...new Set([...tagsByEntryId.values()].flat())];
  if (!names.length) return;
  await tx.insert(tags).values(names.map((name) => ({ name }))).onConflictDoNothing({ target: tags.name });
  const tagRows = await tx.select({ id: tags.id, name: tags.name }).from(tags).where(inArray(tags.name, names));
  const tagIds = new Map(tagRows.map((t) => [t.name, t.id]));
  const links = [...tagsByEntryId].flatMap(([entryId, entryTagNames]) => entryTagNames.map((name) => ({ entryId, tagId: tagIds.get(name)! })));
  await tx.insert(entryTags).values(links).onConflictDoNothing();
}
