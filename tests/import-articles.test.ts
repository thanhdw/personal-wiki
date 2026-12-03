import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { eq } from "drizzle-orm";
import { getArticle, listSubjectArticles, listSubjectMonthlyVndSalaries } from "@/db/queries/articles";
import { countPendingEntries, listPendingEntries, listPendingSubjects } from "@/db/queries/reviews";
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

const acmeBundle = (
  articles: ArticleBundle["articles"],
  salaryPoints?: ArticleBundle["salary_points"],
  reviewed?: ArticleBundle["reviewed"],
): ArticleBundle => ({ subject: "acme-software", articles, salary_points: salaryPoints, reviewed });

const options = { dryRun: false, articleFile: "acme-software.json" };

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
  const stats = await importArticles(testDb, acmeBundle([article("acme-luong", [acmeHashes[1], acmeHashes[0]])]), options);
  assert.deepEqual(stats, { articlesUpserted: 1, articlesDeleted: 0, entriesLinked: 2, salaryPoints: 0, salaryPointsDeleted: 0, entriesReviewed: 2 });
  const detail = await getArticle(testDb, "acme-luong");
  assert.equal(detail?.subject.slug, "acme-software");
  assert.deepEqual(detail?.entries.map((e) => e.originalText), ["Dev 5 năm KN: lương 45tr gross", "Dev 3 năm KN: lương 30tr gross"]);
});

test("importArticles replaces the subject's articles: updates kept ones and deletes missing ones", async () => {
  await importArticles(testDb, acmeBundle([article("acme-luong", [acmeHashes[0]]), article("acme-cu", [acmeHashes[1]])]), options);
  const stats = await importArticles(testDb, acmeBundle([article("acme-luong", acmeHashes, "Tiêu đề mới")]), options);
  assert.deepEqual(stats, { articlesUpserted: 1, articlesDeleted: 1, entriesLinked: 2, salaryPoints: 0, salaryPointsDeleted: 0, entriesReviewed: 2 });
  const list = await listSubjectArticles(testDb, "acme-software");
  assert.deepEqual(list.map((a) => [a.slug, a.title, a.entryCount]), [["acme-luong", "Tiêu đề mới", 2]]);
});

test("importArticles rejects an unknown entry hash and writes nothing", async () => {
  const unknown = "0".repeat(64);
  await assert.rejects(
    importArticles(testDb, acmeBundle([article("acme-luong", [acmeHashes[0], unknown])]), options),
    { message: `Unknown entry hash in article acme-luong: ${unknown}` },
  );
  assert.deepEqual(await listSubjectArticles(testDb, "acme-software"), []);
});

test("importArticles rejects an entry that belongs to another subject", async () => {
  const [globexEntry] = await testDb.select({ hash: entries.contentHash }).from(entries)
    .innerJoin(subjects, eq(subjects.id, entries.subjectId)).where(eq(subjects.slug, "globex"));
  await assert.rejects(
    importArticles(testDb, acmeBundle([article("acme-luong", [globexEntry.hash])]), options),
    { message: `Unknown entry hash in article acme-luong: ${globexEntry.hash}` },
  );
});

test("importArticles rejects an unknown subject", async () => {
  await assert.rejects(
    importArticles(testDb, { subject: "khong-co", articles: [] }, options),
    { message: "Unknown subject: khong-co" },
  );
});

test("importArticles dry run returns the stats and writes nothing", async () => {
  const stats = await importArticles(testDb, acmeBundle([article("acme-luong", acmeHashes)]), { ...options, dryRun: true });
  assert.equal(stats.articlesUpserted, 1);
  assert.deepEqual(await listSubjectArticles(testDb, "acme-software"), []);
});

test("importArticles stores salary points of the article's entries and takes the entry year when none is given", async () => {
  const points = [
    point(acmeHashes[1], 45_000_000),
    point(acmeHashes[0], 25_000_000, { amount_max: 30_000_000, year: 2026, level: "middle", years_experience: 3 }),
  ];
  const stats = await importArticles(testDb, acmeBundle([article("acme-luong", acmeHashes)], points), options);
  assert.equal(stats.salaryPoints, 2);
  const detail = await getArticle(testDb, "acme-luong");
  assert.deepEqual(detail?.salaryPoints.map((p) => [p.year, p.amountMin, p.amountMax, p.level]), [
    [2026, 25_000_000, 30_000_000, "middle"],
    [2025, 45_000_000, null, "senior"],
  ]);
});

test("importArticles replaces salary points on re-import, and a file without them clears them", async () => {
  const points = [point(acmeHashes[0], 10_000_000), point(acmeHashes[1], 20_000_000)];
  await importArticles(testDb, acmeBundle([article("acme-luong", acmeHashes)], points), options);
  const replaced = await importArticles(testDb, acmeBundle([article("acme-luong", acmeHashes)], [point(acmeHashes[1], 30_000_000)]), options);
  assert.equal(replaced.salaryPointsDeleted, 2);
  assert.deepEqual((await getArticle(testDb, "acme-luong"))?.salaryPoints.map((p) => p.amountMin), [30_000_000]);
  const cleared = await importArticles(testDb, acmeBundle([article("acme-luong", acmeHashes)]), options);
  assert.equal(cleared.salaryPointsDeleted, 1);
  assert.equal(await countRows("curated.salary_points"), 0);
});

test("importArticles rejects a salary point on an entry of another subject and keeps the stored data", async () => {
  await importArticles(testDb, acmeBundle([article("acme-luong", acmeHashes)], [point(acmeHashes[0], 30_000_000)]), options);
  const [globexEntry] = await testDb.select({ hash: entries.contentHash }).from(entries)
    .innerJoin(subjects, eq(subjects.id, entries.subjectId)).where(eq(subjects.slug, "globex"));
  await assert.rejects(
    importArticles(testDb, acmeBundle([article("acme-new", acmeHashes)], [point(globexEntry.hash, 40_000_000)]), options),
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
  await importArticles(testDb, acmeBundle([article("acme-luong", acmeHashes)], points), options);
  assert.deepEqual((await listSubjectMonthlyVndSalaries(testDb, "acme-software")).map((p) => p.amountMin), [30_000_000]);
});

test("importArticles dry run reports salary points and writes none", async () => {
  const stats = await importArticles(testDb, acmeBundle([article("acme-luong", acmeHashes)], [point(acmeHashes[0], 30_000_000)]), { ...options, dryRun: true });
  assert.equal(stats.salaryPoints, 1);
  assert.equal(await countRows("curated.salary_points"), 0);
});

test("getArticle orders salary points of the same year by currency, unit, then amount", async () => {
  const points = [
    point(acmeHashes[0], 40_000_000, { year: 2026 }),
    point(acmeHashes[0], 2_000, { year: 2026, currency: "USD" }),
    point(acmeHashes[1], 30_000_000, { year: 2026 }),
    point(acmeHashes[1], 500_000_000, { year: 2026, unit: "year" }),
  ];
  await importArticles(testDb, acmeBundle([article("acme-luong", acmeHashes)], points), options);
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

test("importArticles marks cited entries and the file's reviewed entries as reviewed", async () => {
  const bundle = acmeBundle([article("acme-luong", [acmeHashes[0]])], [], [{ entry: acmeHashes[1], outcome: "skipped" }]);
  const stats = await importArticles(testDb, bundle, options);
  assert.equal(stats.entriesReviewed, 2);
  assert.equal(await countRows("curated.review_runs"), 1);
  assert.equal(await countPendingEntries(testDb, "acme-software"), 0);
});

test("importArticles replaces the subject's reviews on re-import", async () => {
  await importArticles(testDb, acmeBundle([article("acme-luong", [acmeHashes[0]])], [], [{ entry: acmeHashes[1], outcome: "duplicate" }]), options);
  await importArticles(testDb, acmeBundle([article("acme-luong", [acmeHashes[0]])]), options);
  assert.equal(await countRows("curated.review_runs"), 1);
  assert.equal(await countRows("curated.entry_reviews"), 1);
  assert.deepEqual((await listPendingEntries(testDb, "acme-software")).map((e) => e.hash), [acmeHashes[1]]);
});

test("importArticles rejects an unknown hash in reviewed and keeps the stored reviews", async () => {
  await importArticles(testDb, acmeBundle([article("acme-luong", acmeHashes)]), options);
  const unknown = "0".repeat(64);
  await assert.rejects(
    importArticles(testDb, acmeBundle([article("acme-luong", [acmeHashes[0]])], [], [{ entry: unknown, outcome: "skipped" }]), options),
    { message: `Unknown entry hash in reviewed: ${unknown}` },
  );
  assert.equal(await countRows("curated.entry_reviews"), 2);
});

test("importArticles marks an entry behind a salary point as cited", async () => {
  await importArticles(testDb, acmeBundle([article("acme-luong", [acmeHashes[0]])], [point(acmeHashes[1], 45_000_000)]), options);
  assert.equal(await countPendingEntries(testDb, "acme-software"), 0);
});

test("importArticles dry run writes no reviews", async () => {
  await importArticles(testDb, acmeBundle([article("acme-luong", acmeHashes)]), { ...options, dryRun: true });
  assert.equal(await countRows("curated.entry_reviews"), 0);
});

test("importArticles links article tags from the shared tag list", async () => {
  await importArticles(testDb, acmeBundle([{ ...article("acme-luong", acmeHashes), tags: ["lương", "java"] }]), options);
  await importArticles(testDb, acmeBundle([{ ...article("acme-luong", acmeHashes), tags: ["lương"] }]), options);
  assert.equal(await countRows("dim.tags"), 2);
  assert.equal(await countRows("curated.article_tags"), 1);
});

test("listPendingSubjects lists subjects with unreviewed entries, most entries first", async () => {
  await importArticles(testDb, acmeBundle([article("acme-luong", [acmeHashes[0]])]), options);
  const pending = await listPendingSubjects(testDb);
  assert.deepEqual(pending.map((p) => [p.slug, p.pendingCount]), [
    ["acme-software", 1],
    ["globex", 1],
    ["i-h-chua-xac-dinh", 1],
  ]);
  assert.equal(pending[0].latestYear, 2025);
});
