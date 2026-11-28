import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { searchEntries, searchSubjects } from "@/db/queries/search";
import { importBundle } from "@/import/import-bundle";
import { closeTestDb, resetDatabase, testDb } from "./db-helpers";
import { sampleBundle } from "./fixtures";

before(async () => {
  await resetDatabase();
  await importBundle(testDb, sampleBundle(), { dryRun: false, bundleFile: "test.json" });
});
after(closeTestDb);

test("searchEntries matches unaccented text", async () => {
  const hits = await searchEntries(testDb, "luong", {});
  assert.deepEqual(hits.map((h) => h.subjectSlug), ["acme-software"]);
  assert.deepEqual(hits[0].snippet.filter((s) => s.isMatch).map((s) => s.text), ["lương"]);
});

test("searchSubjects finds a subject by alias", async () => {
  assert.deepEqual((await searchSubjects(testDb, "acmesoft")).map((s) => s.slug), ["acme-software"]);
});

test("searchEntries includes entries of a subject named in the query", async () => {
  const hits = await searchEntries(testDb, "luong acmesoft", {});
  assert.ok(hits.some((h) => h.subjectSlug === "acme-software"));
});

test("searchEntries filters by year and section", async () => {
  const hits = await searchEntries(testDb, "thuong", { year: 2026, section: "review" });
  assert.deepEqual(hits.map((h) => h.subjectSlug), ["globex"]);
  assert.equal((await searchEntries(testDb, "thuong", { year: 2022 })).length, 0);
});

test("searchSubjects tolerates a typo", async () => {
  assert.equal((await searchSubjects(testDb, "acme sofware"))[0].slug, "acme-software");
});
