import assert from "node:assert/strict";
import { test } from "node:test";
import { formatPeriod } from "@/lib/period";

test("formatPeriod shows a range, a single year, or nothing", () => {
  assert.deepEqual(
    [formatPeriod(2024, 2026), formatPeriod(2025, 2025), formatPeriod(null, 2026), formatPeriod(2023, null), formatPeriod(null, null)],
    ["2024–2026", "2025", "2026", "2023", ""],
  );
});
