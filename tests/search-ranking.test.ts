import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { searchEntries } from "@/db/queries/search";
import { importBundle } from "@/import/import-bundle";
import { closeTestDb, resetDatabase, testDb } from "./db-helpers";
import { sampleBundle } from "./fixtures";

before(async () => {
  await resetDatabase();
  const bundle = sampleBundle();
  const globexEntry = bundle.entries[1];
  bundle.entries.push(
    { ...globexEntry, original_text: "So với Acme thì Globex thưởng cao hơn", period_year: 2025 },
    { ...globexEntry, original_text: "Globex tăng lương đều", period_year: 2024 },
    { ...globexEntry, original_text: "Globex tăng lương sớm", period_year: 2026 },
  );
  await importBundle(testDb, bundle, { dryRun: false, bundleFile: "test.json" });
});
after(closeTestDb);

test("searchEntries ranks entries of a subject named in the query above text-only matches", async () => {
  const hits = await searchEntries(testDb, "acme", {});
  assert.deepEqual(hits.map((h) => h.subjectSlug), ["acme-software", "globex"]);
});

test("searchEntries breaks equal rank by most recent year", async () => {
  const hits = await searchEntries(testDb, "tang luong globex", {});
  assert.deepEqual(hits.slice(0, 2).map((h) => h.periodYear), [2026, 2024]);
});

test("searchEntries skips the given offset", async () => {
  const all = await searchEntries(testDb, "globex", {});
  const second = await searchEntries(testDb, "globex", {}, { limit: 2, offset: 1 });
  assert.deepEqual(second.map((h) => h.entryId), all.slice(1, 3).map((h) => h.entryId));
});
