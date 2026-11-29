import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { getSubject, latestEntries, listDomains, listImportRuns, listSubjects, listYears, relatedSubjects } from "@/db/queries/browse";
import { importBundle } from "@/import/import-bundle";
import { closeTestDb, resetDatabase, testDb } from "./db-helpers";
import { sampleBundle } from "./fixtures";

before(async () => {
  await resetDatabase();
  const bundle = sampleBundle();
  const older = { ...bundle.entries[0], original_text: "Bài cũ trang 1", batch_label: "[#1 · trang 1]", page_from: 1, page_to: 1 };
  const newer = { ...bundle.entries[0], original_text: "Bài mới trang 50", batch_label: "[#1 · trang 50]", page_from: 50, page_to: 50 };
  await importBundle(testDb, { ...bundle, entries: [...bundle.entries, older, newer] }, { dryRun: false, bundleFile: "t.json" });
});
after(closeTestDb);

test("listDomains counts subjects per domain", async () => {
  const domains = await listDomains(testDb);
  const salary = domains.find((d) => d.slug === "luong-tuyen-dung-it");
  assert.equal(salary?.subjectCount, 3);
  assert.equal(salary?.parentSlug, "it");
});

test("listSubjects sorts by entry count or name", async () => {
  const byEntries = await listSubjects(testDb, "luong-tuyen-dung-it", "entries");
  assert.equal(byEntries[0].slug, "acme-software");
  assert.equal(byEntries[0].entryCount, 3);
  const byName = await listSubjects(testDb, "luong-tuyen-dung-it", "name");
  assert.deepEqual(byName.map((s) => s.slug), ["acme-software", "globex", "i-h-chua-xac-dinh"]);
});

test("getSubject returns aliases, domain and entries newest page first", async () => {
  const subject = await getSubject(testDb, "acme-software");
  assert.deepEqual(subject?.aliases.sort(), ["ACS", "acmesoft"]);
  assert.equal(subject?.domain.slug, "luong-tuyen-dung-it");
  assert.equal(subject?.entries[0].originalText, "Bài mới trang 50");
  assert.equal(subject?.entries.at(-1)?.originalText, "Bài cũ trang 1");
});

test("getSubject returns null for unknown slug", async () => {
  assert.equal(await getSubject(testDb, "nope"), null);
});

test("latestEntries returns entries from the newest pages", async () => {
  const entries = await latestEntries(testDb, 2);
  assert.equal(entries.length, 2);
  assert.equal(entries[0].originalText, "Bài mới trang 50");
  assert.equal(entries[0].subjectSlug, "acme-software");
});

test("listYears returns distinct entry years newest first", async () => {
  assert.deepEqual(await listYears(testDb), [2026, 2022]);
});

test("relatedSubjects lists known subjects of the same domain by entry count, without the subject itself", async () => {
  const related = await relatedSubjects(testDb, "globex");
  assert.deepEqual(related, [{ slug: "acme-software", name: "Acme Software", entryCount: 3 }]);
});

test("listImportRuns returns runs newest first with their stats", async () => {
  await importBundle(testDb, sampleBundle(), { dryRun: false, bundleFile: "again.json" });
  const runs = await listImportRuns(testDb);
  assert.deepEqual(runs.map((r) => r.bundleFile), ["again.json", "t.json"]);
  assert.equal(runs[0].stats?.entriesInserted, 0);
});
