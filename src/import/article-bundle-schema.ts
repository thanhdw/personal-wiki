import { z } from "zod";
import { sections } from "./bundle-schema";

const articleSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  section: z.enum(sections),
  title: z.string().min(1),
  summary: z.string().min(1),
  body_md: z.string().min(1),
  period_from: z.number().int().nullable(),
  period_to: z.number().int().nullable(),
  entries: z.array(z.string().regex(/^[0-9a-f]{64}$/)).min(1),
});

/** Every article of one subject; importing the file replaces that subject's articles. */
export const articleBundleSchema = z.object({
  subject: z.string().min(1),
  articles: z.array(articleSchema),
});

export type ArticleBundle = z.infer<typeof articleBundleSchema>;
