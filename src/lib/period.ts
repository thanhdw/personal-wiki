/** Year range for display: "2024–2026", or one year when both ends match or one is missing. */
export function formatPeriod(from: number | null, to: number | null): string {
  if (from && to && from !== to) return `${from}–${to}`;
  return String(from ?? to ?? "");
}
