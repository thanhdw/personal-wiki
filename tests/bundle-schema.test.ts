import assert from "node:assert/strict";
import { test } from "node:test";
import { bundleSchema } from "@/import/bundle-schema";
import { sampleBundle } from "./fixtures";

test("bundleSchema accepts a valid bundle", () => {
  assert.equal(bundleSchema.safeParse(sampleBundle()).success, true);
});

test("bundleSchema rejects unknown section", () => {
  assert.equal(bundleSchema.safeParse(sampleBundle({ section: "foo" as never })).success, false);
});
