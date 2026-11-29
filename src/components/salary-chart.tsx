import type { SalaryPoint } from "@/db/queries/articles";
import { t } from "@/lib/messages";
import { formatPeriod } from "@/lib/period";
import { formatGross, formatSalary } from "@/lib/salary";

const WIDTH = 600;
const HEIGHT = 260;
const PLOT = { left: 44, right: 12, top: 24, bottom: 28 };
const MILLION = 1_000_000;

/** Smallest round step that gives at most 6 grid lines. */
function gridStep(maxMillions: number): number {
  return [5, 10, 20, 25, 50, 100, 200, 500, 1000].find((step) => maxMillions / step <= 6) ?? Math.ceil(maxMillions / 6);
}

function pointLabel(p: SalaryPoint): string {
  return [p.year, formatSalary(p.amountMin, p.amountMax, p.currency, p.unit), formatGross(p.gross), p.level, p.role]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Plots monthly VND salaries on a year axis: a dot per figure, a vertical bar for a range.
 * Why: server-rendered SVG, so the subject page ships no chart JavaScript.
 * Note: points without a year are left out; the table next to the chart lists them.
 */
export function SalaryChart({ points }: { points: SalaryPoint[] }) {
  const dated = points.filter((p): p is SalaryPoint & { year: number } => p.year !== null);
  if (dated.length === 0) return null;
  const years = dated.map((p) => p.year);
  const [firstYear, lastYear] = [Math.min(...years), Math.max(...years)];
  // Why: one column per calendar year, including years without data, so gaps keep their real width.
  const axisYears = Array.from({ length: lastYear - firstYear + 1 }, (_, i) => firstYear + i);
  const maxMillions = Math.max(...dated.map((p) => (p.amountMax ?? p.amountMin) / MILLION));
  const step = gridStep(maxMillions);
  const top = Math.ceil(maxMillions / step) * step;
  const plotWidth = WIDTH - PLOT.left - PLOT.right;
  const plotHeight = HEIGHT - PLOT.top - PLOT.bottom;
  const band = plotWidth / axisYears.length;
  const bandCenter = (year: number) => PLOT.left + band * (year - firstYear) + band / 2;
  const y = (amount: number) => PLOT.top + plotHeight * (1 - amount / MILLION / top);
  const grid = Array.from({ length: top / step + 1 }, (_, i) => i * step);

  const marks = axisYears.flatMap((year) => {
    // Why: spread by id, not by amount, so a year's dots do not read as a rising trend.
    const inYear = dated.filter((p) => p.year === year).toSorted((a, b) => a.id - b.id);
    const spread = band * 0.6;
    return inYear.map((p, i) => ({
      p,
      x: bandCenter(year) + (inYear.length === 1 ? 0 : spread * (i / (inYear.length - 1) - 0.5)),
    }));
  });

  return (
    <div className="overflow-x-auto rounded-xl border bg-card p-3">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="h-auto w-full min-w-[34rem]"
        role="img"
        aria-label={`${dated.length} ${t("salary.chartSummary")} ${formatPeriod(firstYear, lastYear)}`}
      >
        {grid.map((value) => (
          <g key={value}>
            <line x1={PLOT.left} x2={WIDTH - PLOT.right} y1={y(value * MILLION)} y2={y(value * MILLION)} className="stroke-border" strokeWidth={1} />
            <text x={PLOT.left - 6} y={y(value * MILLION)} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-[11px] tabular-nums">
              {value}
            </text>
          </g>
        ))}
        <text x={0} y={PLOT.top - 12} className="fill-muted-foreground text-[11px]">
          {t("salary.chartAxis")}
        </text>
        {axisYears.map((year) => (
          <text key={year} x={bandCenter(year)} y={HEIGHT - 8} textAnchor="middle" className="fill-muted-foreground text-[11px] tabular-nums">
            {year}
          </text>
        ))}
        {marks.map(({ p, x }) => {
          const yMin = y(p.amountMin);
          const yMax = y(p.amountMax ?? p.amountMin);
          const isRange = yMin - yMax >= 1;
          return (
            <g key={p.id} className="text-primary">
              <title>{pointLabel(p)}</title>
              {isRange && <line x1={x} x2={x} y1={yMin} y2={yMax} stroke="currentColor" strokeWidth={3} strokeLinecap="round" />}
              <circle cx={x} cy={yMin} r={4} fill="currentColor" className="stroke-card" strokeWidth={2} />
              {isRange && <circle cx={x} cy={yMax} r={4} fill="currentColor" className="stroke-card" strokeWidth={2} />}
              <rect x={x - 8} y={yMax - 8} width={16} height={yMin - yMax + 16} fill="transparent" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
