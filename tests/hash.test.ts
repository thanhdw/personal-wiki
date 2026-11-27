import assert from "node:assert/strict";
import { test } from "node:test";
import { contentHash, normalizeText } from "@/import/hash";

test("normalizeText unifies NFC and spaces but keeps newlines", () => {
  assert.equal(normalizeText("  Lương  30tr \n  tháng 13 "), "Lương 30tr\ntháng 13");
});

test("contentHash ignores whitespace differences", () => {
  const label = "[#1 · trang 1–9]";
  assert.equal(contentHash("demo:1", "review", label, "a  b"), contentHash("demo:1", "review", label, "a b"));
});

test("contentHash differs by section", () => {
  assert.notEqual(contentHash("k", "review", "l", "x"), contentHash("k", "interview", "l", "x"));
});
