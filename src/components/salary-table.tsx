import type { SalaryPoint } from "@/db/queries/articles";
import { t } from "@/lib/messages";
import { formatGross, formatSalary } from "@/lib/salary";

const plain = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

export function SalaryTable({ points, caption }: { points: SalaryPoint[]; caption: string }) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full min-w-[36rem] text-left text-sm">
        <caption className="px-4 pt-3 text-left font-medium">{caption}</caption>
        <thead className="text-muted-foreground">
          <tr className="border-b">
            <th scope="col" className="px-4 py-2 font-medium">{t("salary.year")}</th>
            <th scope="col" className="px-4 py-2 font-medium">{t("salary.amount")}</th>
            <th scope="col" className="px-4 py-2 font-medium">{t("salary.grossNet")}</th>
            <th scope="col" className="px-4 py-2 font-medium">{t("salary.role")}</th>
            <th scope="col" className="px-4 py-2 font-medium">{t("salary.level")}</th>
            <th scope="col" className="px-4 py-2 text-right font-medium">{t("salary.experience")}</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.id} className="border-b last:border-0">
              <td className="px-4 py-2 tabular-nums">{p.year ?? "—"}</td>
              <td className="px-4 py-2 font-medium tabular-nums">{formatSalary(p.amountMin, p.amountMax, p.currency, p.unit)}</td>
              <td className="px-4 py-2">{formatGross(p.gross)}</td>
              <td className="px-4 py-2">{p.role}</td>
              <td className="px-4 py-2">{p.level}</td>
              <td className="px-4 py-2 text-right tabular-nums">{p.yearsExperience === null ? "" : plain.format(p.yearsExperience)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
