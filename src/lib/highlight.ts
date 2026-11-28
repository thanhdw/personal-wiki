const SNIPPET_RADIUS = 120;

export type SnippetSegment = { readonly text: string; readonly isMatch: boolean };

/**
 * Maps each UTF-16 unit to its lowercase base letter.
 * Rule: the output has the same length as the input, so indexes found in it slice the original text.
 */
export function unaccent(text: string): string {
  let flat = "";
  for (const unit of text.split("")) {
    const base = unit === "đ" || unit === "Đ" ? "d" : unit.normalize("NFD")[0].toLowerCase();
    flat += base.length === 1 ? base : unit;
  }
  return flat;
}

const isLowSurrogate = (text: string, index: number) => /[\uDC00-\uDFFF]/.test(text.charAt(index));

function findMatchRanges(flat: string, words: readonly string[], start: number, end: number): [number, number][] {
  const ranges: [number, number][] = [];
  for (const word of words) {
    for (let i = flat.indexOf(word, start); i >= 0 && i < end; i = flat.indexOf(word, i + word.length)) {
      ranges.push([i, Math.min(i + word.length, end)]);
    }
  }
  return ranges.toSorted((a, b) => a[0] - b[0] || b[1] - a[1]);
}

/**
 * Cuts an excerpt around the first query word and splits it into plain and matched segments.
 * Rule: matching ignores accents and case; segments keep the original text, rendered as text by the caller.
 */
export function highlightSnippet(rawText: string, query: string): SnippetSegment[] {
  // Why: some keyboards store accents as separate marks; NFC folds them so offsets in `flat` line up.
  const text = rawText.normalize("NFC");
  const flat = unaccent(text);
  const words = unaccent(query.normalize("NFC")).split(/\s+/).filter((w) => w.length > 1);
  const firstHits = words.map((w) => flat.indexOf(w)).filter((i) => i >= 0);
  let start = firstHits.length ? Math.max(0, Math.min(...firstHits) - SNIPPET_RADIUS) : 0;
  let end = Math.min(text.length, start + SNIPPET_RADIUS * 2);
  // Why: never cut an emoji or other surrogate pair in half at the excerpt edges.
  if (isLowSurrogate(text, start)) start += 1;
  if (isLowSurrogate(text, end)) end -= 1;

  const segments: SnippetSegment[] = [];
  const pushPlain = (from: number, to: number) => {
    if (to > from) segments.push({ text: text.slice(from, to), isMatch: false });
  };
  let cursor = start;
  for (const [from, to] of findMatchRanges(flat, words, start, end)) {
    if (from < cursor) continue;
    pushPlain(cursor, from);
    segments.push({ text: text.slice(from, to), isMatch: true });
    cursor = to;
  }
  pushPlain(cursor, end);
  if (start > 0) segments.unshift({ text: "…", isMatch: false });
  if (end < text.length) segments.push({ text: "…", isMatch: false });
  return segments;
}
