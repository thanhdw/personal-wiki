import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { eq } from "drizzle-orm";
import { getArticle, listSubjectArticles } from "@/db/queries/articles";
import { entries, subjects } from "@/db/schema";
import type { ArticleBundle } from "@/import/article-bundle-schema";
import { importArticles } from "@/import/import-articles";
import { importBundle } from "@/import/import-bundle";
import { closeTestDb, resetDatabase, testDb } from "./db-helpers";
import { sampleBundle } from "./fixtures";

let acmeHashes: string[] = [];

beforeEach(async () => {
  await resetDatabase();
  const bundle = sampleBundle();
  bundle.entries.push({ ...bundle.entries[0], original_text: "Dev 5 năm KN: lương 45tr gross", period_year: 2025 });
  await importBundle(testDb, bundle, { dryRun: false, bundleFile: "t.json" });
  const rows = await testDb
    .select({ hash: entries.contentHash, text: entries.originalText })
    .from(entries)
    .innerJoin(subjects, eq(subjects.id, entries.subjectId))
    .where(eq(subjects.slug, "acme-software"))
    .orderBy(entries.originalText);
  acmeHashes = rows.map((r) => r.hash);
});
after(closeTestDb);

const article = (slug: string, entryHashes: string[], title = "Lương Acme theo số năm kinh nghiệm") => ({
  slug,
  section: "review" as const,
  title,
  summary: "Mức lương gross theo số năm kinh nghiệm.",
  body_md: "## Tổng quan\n\nSo với [[globex|Globex]] thì cao hơn.",
  period_from: 2025,
  period_to: 2026,
  entries: entryHashes,
});

const acmeBundle = (articles: ArticleBundle["articles"]): ArticleBundle => ({ subject: "acme-software", articles });

test("importArticles links each article to its entries in the given order", async () => {
  const stats = await importArticles(testDb, acmeBundle([article("acme-luong", [acmeHashes[1], acmeHashes[0]])]), { dryRun: false });
  assert.deepEqual(stats, { articlesUpserted: 1, articlesDeleted: 0, entriesLinked: 2 });
  const detail = await getArticle(testDb, "acme-luong");
  assert.equal(detail?.subject.slug, "acme-software");
  assert.deepEqual(detail?.entries.map((e) => e.originalText), ["Dev 5 năm KN: lương 45tr gross", "Dev 3 năm KN: lương 30tr gross"]);
});

test("importArticles replaces the subject's articles: updates kept ones and deletes missing ones", async () => {
  await importArticles(testDb, acmeBundle([article("acme-luong", [acmeHashes[0]]), article("acme-cu", [acmeHashes[1]])]), { dryRun: false });
  const stats = await importArticles(testDb, acmeBundle([article("acme-luong", acmeHashes, "Tiêu đề mới")]), { dryRun: false });
  assert.deepEqual(stats, { articlesUpserted: 1, articlesDeleted: 1, entriesLinked: 2 });
  const list = await listSubjectArticles(testDb, "acme-software");
  assert.deepEqual(list.map((a) => [a.slug, a.title, a.entryCount]), [["acme-luong", "Tiêu đề mới", 2]]);
});

test("importArticles rejects an unknown entry hash and writes nothing", async () => {
  const unknown = "0".repeat(64);
  await assert.rejects(
    importArticles(testDb, acmeBundle([article("acme-luong", [acmeHashes[0], unknown])]), { dryRun: false }),
    { message: `Unknown entry hash in article acme-luong: ${unknown}` },
  );
  assert.deepEqual(await listSubjectArticles(testDb, "acme-software"), []);
});

test("importArticles rejects an entry that belongs to another subject", async () => {
  const [globexEntry] = await testDb.select({ hash: entries.contentHash }).from(entries)
    .innerJoin(subjects, eq(subjects.id, entries.subjectId)).where(eq(subjects.slug, "globex"));
  await assert.rejects(
    importArticles(testDb, acmeBundle([article("acme-luong", [globexEntry.hash])]), { dryRun: false }),
    { message: `Unknown entry hash in article acme-luong: ${globexEntry.hash}` },
  );
});

test("importArticles rejects an unknown subject", async () => {
  await assert.rejects(
    importArticles(testDb, { subject: "khong-co", articles: [] }, { dryRun: false }),
    { message: "Unknown subject: khong-co" },
  );
});

test("importArticles dry run returns the stats and writes nothing", async () => {
  const stats = await importArticles(testDb, acmeBundle([article("acme-luong", acmeHashes)]), { dryRun: true });
  assert.equal(stats.articlesUpserted, 1);
  assert.deepEqual(await listSubjectArticles(testDb, "acme-software"), []);
});
