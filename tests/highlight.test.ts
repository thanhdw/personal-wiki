import assert from "node:assert/strict";
import { test } from "node:test";
import { highlightSnippet } from "@/lib/highlight";

test("highlightSnippet escapes HTML in the source text", () => {
  const html = highlightSnippet("<script>alert(1)</script> lương 30tr", "luong");
  assert.ok(!html.includes("<script>"));
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /<mark>lương<\/mark>/);
});

test("highlightSnippet escapes HTML inside a match", () => {
  assert.equal(highlightSnippet("a <b> c", "<b>"), "a <mark>&lt;b&gt;</mark> c");
});
