import { z } from "zod";

export const sections = ["review", "interview", "location", "content"] as const;
export const entryKinds = ["experience", "quote", "knowledge", "data"] as const;

const entrySchema = z.object({
  subject: z.string().min(1),
  section: z.enum(sections),
  kind: z.enum(entryKinds),
  batch_label: z.string().min(1),
  page_from: z.number().int().nullable(),
  page_to: z.number().int().nullable(),
  original_text: z.string().min(1),
  /** Ignored on import; kept optional so older bundles still parse. */
  edited_text: z.string().nullable().optional(),
  edit_note: z.string().nullable().optional(),
  period_year: z.number().int().nullable(),
  location: z.string().nullable(),
  tags: z.array(z.string()),
});

export const bundleSchema = z.object({
  schema_version: z.literal(1),
  source: z.object({
    key: z.string().min(1),
    kind: z.enum(["discussion", "web_article", "social_post", "ai_answer", "personal"]),
    raw_ref: z.string().nullable(),
    title: z.string().min(1),
    url: z.string().nullable(),
  }),
  domains: z.array(z.object({ slug: z.string().min(1), name: z.string().min(1), parent: z.string().nullable() })),
  subjects: z.array(z.object({
    slug: z.string().min(1),
    name: z.string().min(1),
    type: z.string().min(1),
    domain: z.string().min(1),
    aliases: z.array(z.string()),
    status: z.enum(["known", "unidentified"]),
  })),
  page_periods: z.array(z.object({
    page_from: z.number().int(),
    page_to: z.number().int(),
    year: z.number().int(),
    month: z.number().int(),
  })),
  entries: z.array(entrySchema),
  links: z.array(z.unknown()),
  articles: z.array(z.unknown()),
  media: z.array(z.unknown()),
});

export type Bundle = z.infer<typeof bundleSchema>;
