import assert from "node:assert/strict";
import { test } from "node:test";
import { highlightSnippet } from "@/lib/highlight";

const marked = (text: string, query: string) =>
  highlightSnippet(text, query).filter((s) => s.isMatch).map((s) => s.text);

test("highlightSnippet marks unaccented matches and keeps the original text", () => {
  const segments = highlightSnippet("Dev 3 năm: lương 30tr", "luong");
  assert.deepEqual(segments, [
    { text: "Dev 3 năm: ", isMatch: false },
    { text: "lương", isMatch: true },
    { text: " 30tr", isMatch: false },
  ]);
});

test("highlightSnippet returns markup as plain text", () => {
  assert.deepEqual(marked("a <b> c", "<b>"), ["<b>"]);
});

test("highlightSnippet keeps match positions after an emoji", () => {
  assert.deepEqual(marked("😀😀 thưởng Tết", "thuong"), ["thưởng"]);
});

test("highlightSnippet marks every query word", () => {
  assert.deepEqual(marked("lương cao, thưởng ít", "luong thuong"), ["lương", "thưởng"]);
});

test("highlightSnippet without a match returns the start of the text", () => {
  assert.deepEqual(highlightSnippet("abc", "xyz"), [{ text: "abc", isMatch: false }]);
});

test("highlightSnippet marks the longer word when one query word is a prefix of another", () => {
  assert.deepEqual(marked("anh em", "an anh"), ["anh"]);
});

test("highlightSnippet marks decomposed Vietnamese text", () => {
  assert.deepEqual(marked("lương 30tr", "luong"), ["lương"]);
});

test("highlightSnippet never splits an emoji at the excerpt edge", () => {
  const text = `${"a".repeat(10)}😀${"b".repeat(119)}luong${"c".repeat(300)}😀`;
  const joined = highlightSnippet(text, "luong").map((s) => s.text).join("");
  assert.equal(/[\uD800-\uDFFF]/.test(joined.replace(/😀/g, "")), false);
});
