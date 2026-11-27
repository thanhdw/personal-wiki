import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { importBundle } from "@/import/import-bundle";
import type { Bundle } from "@/import/bundle-schema";
import { closeTestDb, countRows, entrySubjectSlugs, firstEntry, resetDatabase, testDb } from "./db-helpers";
import { sampleBundle } from "./fixtures";

const run = (bundle: Bundle, dryRun = false) => importBundle(testDb, bundle, { dryRun, bundleFile: "test.json" });

function renamed(bundle: Bundle, from: string, to: string): Bundle {
  return {
    ...bundle,
    subjects: bundle.subjects.map((s) => (s.slug === from ? { ...s, slug: to, name: "INITECH", status: "known" as const } : s)),
    entries: bundle.entries.map((e) => (e.subject === from ? { ...e, subject: to } : e)),
  };
}

beforeEach(resetDatabase);
after(closeTestDb);

test("importBundle inserts entries and subjects", async () => {
  const stats = await run(sampleBundle());
  assert.equal(stats.entriesInserted, 3);
  assert.equal(await countRows("subjects"), 3);
  assert.equal(await countRows("subject_aliases"), 2);
});

test("importBundle twice inserts nothing the second time", async () => {
  await run(sampleBundle());
  const stats = await run(sampleBundle());
  assert.equal(stats.entriesInserted, 0);
  assert.equal(await countRows("entries"), 3);
});

test("importBundle moves entries when subject renamed", async () => {
  await run(sampleBundle());
  const stats = await run(renamed(sampleBundle(), "i-h-chua-xac-dinh", "initech"));
  assert.equal(stats.subjectsDeleted, 1);
  assert.deepEqual(await entrySubjectSlugs(), ["acme-software", "globex", "initech"]);
});

test("importBundle updates edited_text but never original_text", async () => {
  const bundle = sampleBundle();
  await run(bundle);
  const edited = { ...bundle, entries: bundle.entries.map((e, i) => (i === 0 ? { ...e, edited_text: "Bản biên tập" } : e)) };
  const stats = await run(edited);
  const row = await firstEntry();
  assert.equal(stats.entriesUpdated, 3);
  assert.equal(row.editedText, "Bản biên tập");
  assert.equal(row.originalText, bundle.entries[0].original_text);
});

test("dry run writes nothing", async () => {
  const stats = await run(sampleBundle(), true);
  assert.equal(stats.entriesInserted, 3);
  assert.equal(await countRows("entries"), 0);
  assert.equal(await countRows("import_runs"), 0);
});

test("importBundle keeps the same text under two subjects", async () => {
  const bundle = sampleBundle();
  const shared = { ...bundle.entries[0], subject: "globex" };
  const stats = await run({ ...bundle, entries: [...bundle.entries, shared] });
  assert.equal(stats.entriesInserted, 4);
  assert.equal((await run({ ...bundle, entries: [...bundle.entries, shared] })).entriesInserted, 0);
});

test("importBundle moves aliases when a subject is renamed", async () => {
  await run(sampleBundle());
  const bundle = sampleBundle();
  const renamedBundle: Bundle = {
    ...bundle,
    subjects: bundle.subjects.map((s) => (s.slug === "acme-software" ? { ...s, slug: "acme-software-co", name: "Acme Software Co" } : s)),
    entries: bundle.entries.map((e) => (e.subject === "acme-software" ? { ...e, subject: "acme-software-co" } : e)),
  };
  await run(renamedBundle);
  assert.equal(await countRows("subject_aliases"), 2);
});
