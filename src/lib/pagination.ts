export type Page<T> = { items: T[]; page: number; pageCount: number };

/** Highest page a URL may ask for; keeps the SQL offset a small safe integer. */
export const MAX_PAGE = 10_000;

/** Reads a 1-based page number from a query value; anything else means page 1. */
export function parsePage(raw: string | undefined): number {
  const page = Number(raw);
  return Number.isInteger(page) && page > 0 && page <= MAX_PAGE ? page : 1;
}

/** Cuts one page out of a list. Rule: a page past the end shows the last page. */
export function paginate<T>(items: readonly T[], page: number, pageSize: number): Page<T> {
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(page, pageCount);
  const start = (current - 1) * pageSize;
  return { items: items.slice(start, start + pageSize), page: current, pageCount };
}

/**
 * Link to one page of a listing, keeping the other query values.
 * Rule: empty values and page 1 are left out so the first page has a clean URL.
 */
export function pageHref(path: string, params: Record<string, string>, page: number): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (key !== "page" && value) query.set(key, value);
  }
  if (page > 1) query.set("page", String(page));
  const text = query.toString();
  return text ? `${path}?${text}` : path;
}
