import { z } from "zod";
import { sections } from "./bundle-schema";

const entryHash = z.string().regex(/^[0-9a-f]{64}$/);

const articleSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  section: z.enum(sections),
  title: z.string().min(1),
  summary: z.string().min(1),
  body_md: z.string().min(1),
  period_from: z.number().int().nullable(),
  period_to: z.number().int().nullable(),
  entries: z.array(entryHash).min(1),
  tags: z.array(z.string().min(1)).default([]),
});

const amount = z.number().positive();
/** Why: catches VND written in millions ("25") instead of full units (25000000). */
const MIN_VND_AMOUNT = 100_000;

/** One salary figure stated in an entry, in full units (25 triệu → 25000000), never converted between currencies. */
const salaryPointSchema = z
  .object({
    entry: entryHash,
    amount_min: amount,
    amount_max: amount.nullable(),
    currency: z.enum(["VND", "USD"]),
    unit: z.enum(["month", "year"]),
    gross: z.boolean().nullable(),
    role: z.string().min(1).nullable(),
    level: z.string().min(1).nullable(),
    years_experience: z.number().nonnegative().nullable(),
    year: z.number().int().min(1990).max(2100).nullable(),
  })
  .refine((p) => p.amount_max === null || p.amount_max >= p.amount_min, { message: "amount_max must be >= amount_min" })
  .refine((p) => p.currency !== "VND" || p.amount_min >= MIN_VND_AMOUNT, { message: "VND amounts must be in full units, e.g. 25000000" });

/** An entry read during cleaning but not cited; cited entries are recorded from the articles themselves. */
const reviewedEntrySchema = z.object({
  entry: entryHash,
  outcome: z.enum(["skipped", "duplicate"]),
});

/** Every article, salary point and review of one subject; importing the file replaces all three for that subject. */
export const articleBundleSchema = z.object({
  subject: z.string().min(1),
  articles: z.array(articleSchema),
  salary_points: z.array(salaryPointSchema).default([]),
  reviewed: z.array(reviewedEntrySchema).default([]),
});

export type ArticleBundle = z.input<typeof articleBundleSchema>;
export type SalaryPointInput = z.infer<typeof salaryPointSchema>;
export type ReviewedEntryInput = z.infer<typeof reviewedEntrySchema>;
