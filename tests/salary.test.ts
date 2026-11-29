import assert from "node:assert/strict";
import { test } from "node:test";
import { formatGross, formatSalary } from "@/lib/salary";

test("formatSalary shows VND in millions with a range, and other currencies as written", () => {
  assert.deepEqual(
    [
      formatSalary(25_000_000, 30_000_000, "VND", "month"),
      formatSalary(12_700_000, null, "VND", "month"),
      formatSalary(750_000_000, 750_000_000, "VND", "year"),
      formatSalary(2_000, null, "USD", "month"),
      formatSalary(25_000_000, 25_040_000, "VND", "month"),
    ],
    ["25–30 triệu/tháng", "12,7 triệu/tháng", "750 triệu/năm", "2.000 USD/tháng", "25 triệu/tháng"],
  );
});

test("formatGross is empty when the post did not say gross or net", () => {
  assert.deepEqual([formatGross(true), formatGross(false), formatGross(null)], ["gross", "net", ""]);
});
