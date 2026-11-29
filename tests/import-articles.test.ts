import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { eq } from "drizzle-orm";
import { getArticle, listSubjectArticles, listSubjectMonthlyVndSalaries } from "@/db/queries/articles";
import { entries, subjects } from "@/db/schema";
import { articleBundleSchema, type ArticleBundle } from "@/import/article-bundle-schema";
import { importArticles } from "@/import/import-articles";
import { importBundle } from "@/import/import-bundle";
import { closeTestDb, countRows, resetDatabase, testDb } from "./db-helpers";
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

const acmeBundle = (articles: ArticleBundle["articles"], salaryPoints?: ArticleBundle["salary_points"]): ArticleBundle =>
  ({ subject: "acme-software", articles, salary_points: salaryPoints });

const point = (entry: string, amountMin: number, overrides: Partial<NonNullable<ArticleBundle["salary_points"]>[number]> = {}) => ({
  entry,
  amount_min: amountMin,
  amount_max: null,
  currency: "VND" as const,
  unit: "month" as const,
  gross: true,
  role: "Java dev",
  level: "senior",
  years_experience: 5,
  year: null,
  ...overrides,
});

test("importArticles links each article to its entries in the given order", async () => {
  const stats = await importArticles(testDb, acmeBundle([article("acme-luong", [acmeHashes[1], acmeHashes[0]])]), { dryRun: false });
  assert.deepEqual(stats, { articlesUpserted: 1, articlesDeleted: 0, entriesLinked: 2, salaryPoints: 0, salaryPointsDeleted: 0 });
  const detail = await getArticle(testDb, "acme-luong");
  assert.equal(detail?.subject.slug, "acme-software");
  assert.deepEqual(detail?.entries.map((e) => e.originalText), ["Dev 5 năm KN: lương 45tr gross", "Dev 3 năm KN: lương 30tr gross"]);
});

test("importArticles replaces the subject's articles: updates kept ones and deletes missing ones", async () => {
  await importArticles(testDb, acmeBundle([article("acme-luong", [acmeHashes[0]]), article("acme-cu", [acmeHashes[1]])]), { dryRun: false });
  const stats = await importArticles(testDb, acmeBundle([article("acme-luong", acmeHashes, "Tiêu đề mới")]), { dryRun: false });
  assert.deepEqual(stats, { articlesUpserted: 1, articlesDeleted: 1, entriesLinked: 2, salaryPoints: 0, salaryPointsDeleted: 0 });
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

test("importArticles stores salary points of the article's entries and takes the entry year when none is given", async () => {
  const points = [
    point(acmeHashes[1], 45_000_000),
    point(acmeHashes[0], 25_000_000, { amount_max: 30_000_000, year: 2026, level: "middle", years_experience: 3 }),
  ];
  const stats = await importArticles(testDb, acmeBundle([article("acme-luong", acmeHashes)], points), { dryRun: false });
  assert.equal(stats.salaryPoints, 2);
  const detail = await getArticle(testDb, "acme-luong");
  assert.deepEqual(detail?.salaryPoints.map((p) => [p.year, p.amountMin, p.amountMax, p.level]), [
    [2026, 25_000_000, 30_000_000, "middle"],
    [2025, 45_000_000, null, "senior"],
  ]);
});

test("importArticles replaces salary points on re-import, and a file without them clears them", async () => {
  const points = [point(acmeHashes[0], 10_000_000), point(acmeHashes[1], 20_000_000)];
  await importArticles(testDb, acmeBundle([article("acme-luong", acmeHashes)], points), { dryRun: false });
  const replaced = await importArticles(testDb, acmeBundle([article("acme-luong", acmeHashes)], [point(acmeHashes[1], 30_000_000)]), { dryRun: false });
  assert.equal(replaced.salaryPointsDeleted, 2);
  assert.deepEqual((await getArticle(testDb, "acme-luong"))?.salaryPoints.map((p) => p.amountMin), [30_000_000]);
  const cleared = await importArticles(testDb, acmeBundle([article("acme-luong", acmeHashes)]), { dryRun: false });
  assert.equal(cleared.salaryPointsDeleted, 1);
  assert.equal(await countRows("salary_points"), 0);
});

test("importArticles rejects a salary point on an entry of another subject and keeps the stored data", async () => {
  await importArticles(testDb, acmeBundle([article("acme-luong", acmeHashes)], [point(acmeHashes[0], 30_000_000)]), { dryRun: false });
  const [globexEntry] = await testDb.select({ hash: entries.contentHash }).from(entries)
    .innerJoin(subjects, eq(subjects.id, entries.subjectId)).where(eq(subjects.slug, "globex"));
  await assert.rejects(
    importArticles(testDb, acmeBundle([article("acme-new", acmeHashes)], [point(globexEntry.hash, 40_000_000)]), { dryRun: false }),
    { message: `Unknown entry hash in salary point: ${globexEntry.hash}` },
  );
  assert.deepEqual((await listSubjectArticles(testDb, "acme-software")).map((a) => a.slug), ["acme-luong"]);
  assert.deepEqual((await getArticle(testDb, "acme-luong"))?.salaryPoints.map((p) => p.amountMin), [30_000_000]);
});

test("listSubjectMonthlyVndSalaries keeps only monthly VND points of the subject", async () => {
  const points = [
    point(acmeHashes[0], 30_000_000),
    point(acmeHashes[0], 2_000, { currency: "USD" }),
    point(acmeHashes[1], 500_000_000, { unit: "year" }),
  ];
  await importArticles(testDb, acmeBundle([article("acme-luong", acmeHashes)], points), { dryRun: false });
  assert.deepEqual((await listSubjectMonthlyVndSalaries(testDb, "acme-software")).map((p) => p.amountMin), [30_000_000]);
});

test("importArticles dry run reports salary points and writes none", async () => {
  const stats = await importArticles(testDb, acmeBundle([article("acme-luong", acmeHashes)], [point(acmeHashes[0], 30_000_000)]), { dryRun: true });
  assert.equal(stats.salaryPoints, 1);
  assert.equal(await countRows("salary_points"), 0);
});

test("getArticle orders salary points of the same year by currency, unit, then amount", async () => {
  const points = [
    point(acmeHashes[0], 40_000_000, { year: 2026 }),
    point(acmeHashes[0], 2_000, { year: 2026, currency: "USD" }),
    point(acmeHashes[1], 30_000_000, { year: 2026 }),
    point(acmeHashes[1], 500_000_000, { year: 2026, unit: "year" }),
  ];
  await importArticles(testDb, acmeBundle([article("acme-luong", acmeHashes)], points), { dryRun: false });
  const detail = await getArticle(testDb, "acme-luong");
  assert.deepEqual(detail?.salaryPoints.map((p) => [p.currency, p.unit, p.amountMin]), [
    ["USD", "month", 2_000],
    ["VND", "month", 30_000_000],
    ["VND", "month", 40_000_000],
    ["VND", "year", 500_000_000],
  ]);
});

test("articleBundleSchema rejects a range whose maximum is below its minimum", () => {
  const result = articleBundleSchema.safeParse(acmeBundle([], [point("a".repeat(64), 30_000_000, { amount_max: 20_000_000 })]));
  assert.equal(result.success, false);
});

test("articleBundleSchema rejects VND written in millions instead of full units", () => {
  const result = articleBundleSchema.safeParse(acmeBundle([], [point("a".repeat(64), 25)]));
  assert.equal(result.success, false);
});

test("articleBundleSchema rejects a year outside 1990–2100", () => {
  const result = articleBundleSchema.safeParse(acmeBundle([], [point("a".repeat(64), 25_000_000, { year: 25 })]));
  assert.equal(result.success, false);
});
