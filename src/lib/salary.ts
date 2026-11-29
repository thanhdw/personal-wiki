import { t } from "@/lib/messages";

const MILLION = 1_000_000;
const millions = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
const plain = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 });

/** Salary for display: VND in millions ("25–30 triệu/tháng"), other currencies as written ("2.000 USD/năm"). */
export function formatSalary(amountMin: number, amountMax: number | null, currency: string, unit: string): string {
  const format = (n: number) => (currency === "VND" ? millions.format(n / MILLION) : plain.format(n));
  const [low, high] = [format(amountMin), amountMax === null ? null : format(amountMax)];
  const range = high !== null && high !== low ? `${low}–${high}` : low;
  const suffix = currency === "VND" ? t("salary.million") : currency;
  return `${range} ${suffix}${t(`salary.per.${unit}`)}`;
}

/** Gross, net, or empty when the post did not say. */
export function formatGross(gross: boolean | null): string {
  if (gross === null) return "";
  return gross ? t("salary.gross") : t("salary.net");
}
