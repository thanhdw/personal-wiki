const SNIPPET_RADIUS = 120;

/** Maps each character to its base letter, keeping the string length so indexes line up with the original. */
export function unaccent(text: string): string {
  return [...text]
    .map((ch) => (ch === "đ" ? "d" : ch === "Đ" ? "D" : ch.normalize("NFD").replace(/\p{M}/gu, "")[0] ?? ch))
    .join("")
    .toLowerCase();
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Returns an HTML-escaped excerpt around the first query word, with every word wrapped in <mark>. */
export function highlightSnippet(text: string, query: string): string {
  const flat = unaccent(text);
  const words = unaccent(query).split(/\s+/).filter((w) => w.length > 1);
  const first = Math.min(...words.map((w) => flat.indexOf(w)).filter((i) => i >= 0), Number.MAX_SAFE_INTEGER);
  const start = first === Number.MAX_SAFE_INTEGER ? 0 : Math.max(0, first - SNIPPET_RADIUS);
  const end = Math.min(text.length, start + SNIPPET_RADIUS * 2);
  const ranges: [number, number][] = [];
  for (const word of words) {
    for (let i = flat.indexOf(word, start); i >= 0 && i < end; i = flat.indexOf(word, i + word.length)) {
      ranges.push([i, Math.min(i + word.length, end)]);
    }
  }
  ranges.sort((a, b) => a[0] - b[0]);
  let html = start > 0 ? "…" : "";
  let cursor = start;
  for (const [from, to] of ranges) {
    if (from < cursor) continue;
    html += escapeHtml(text.slice(cursor, from)) + "<mark>" + escapeHtml(text.slice(from, to)) + "</mark>";
    cursor = to;
  }
  html += escapeHtml(text.slice(cursor, end)) + (end < text.length ? "…" : "");
  return html;
}
