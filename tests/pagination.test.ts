import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_PAGE, pageHref, paginate, parsePage } from "@/lib/pagination";

test("parsePage reads a positive page number", () => {
  assert.equal(parsePage("3"), 3);
});

test("parsePage falls back to page 1 for missing, zero, negative or non-numeric input", () => {
  assert.deepEqual([parsePage(undefined), parsePage("0"), parsePage("-2"), parsePage("abc"), parsePage("1.5")], [1, 1, 1, 1, 1]);
});

test("paginate returns the items of the requested page and the page count", () => {
  const items = Array.from({ length: 45 }, (_, i) => i);
  const result = paginate(items, 3, 20);
  assert.deepEqual(result, { items: [40, 41, 42, 43, 44], page: 3, pageCount: 3 });
});

test("paginate clamps a page past the end to the last page", () => {
  const result = paginate([1, 2, 3], 9, 2);
  assert.deepEqual(result, { items: [3], page: 2, pageCount: 2 });
});

test("paginate of an empty list is one empty page", () => {
  assert.deepEqual(paginate([], 1, 20), { items: [], page: 1, pageCount: 1 });
});

test("pageHref keeps the other query values and sets the page", () => {
  assert.equal(pageHref("/search", { q: "acme", domain: "" }, 3), "/search?q=acme&page=3");
});

test("pageHref drops the page value for page 1", () => {
  assert.equal(pageHref("/search", { q: "acme", page: "4" }, 1), "/search?q=acme");
});

test("parsePage falls back to page 1 for a page number too large to query", () => {
  assert.deepEqual([parsePage("1e20"), parsePage("99999999999999999999"), parsePage(String(MAX_PAGE + 1))], [1, 1, 1]);
});
