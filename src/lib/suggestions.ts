import { z } from "zod";

const SUGGESTION_TIMEOUT_MS = 5000;

const suggestionSchema = z.object({
  slug: z.string(),
  name: z.string(),
  entryCount: z.number(),
});
const responseSchema = z.object({ subjects: z.array(suggestionSchema) });

export type SubjectSuggestion = z.infer<typeof suggestionSchema>;

/**
 * Fetches subject suggestions for the search box.
 * Fails: throws on a non-2xx status, an invalid body, a timeout, or when the caller aborts.
 */
export async function fetchSuggestions(query: string, signal: AbortSignal): Promise<SubjectSuggestion[]> {
  const url = `/api/search?${new URLSearchParams({ q: query })}`;
  const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(SUGGESTION_TIMEOUT_MS)]) });
  if (!response.ok) throw new Error(`Suggestion request failed with status ${response.status}`);
  return responseSchema.parse(await response.json()).subjects;
}
