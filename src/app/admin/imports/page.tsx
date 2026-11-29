import { connection } from "next/server";
import { db } from "@/db/client";
import { listImportRuns } from "@/db/queries/browse";
import { t } from "@/lib/messages";

const STAT_KEYS = ["entriesInserted", "entriesUpdated", "subjectsUpserted", "subjectsDeleted"] as const;

const formatTime = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });

export default async function ImportRunsPage() {
  await connection();
  const runs = await listImportRuns(db);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold tracking-tight">{t("imports.title")}</h1>
      {runs.length === 0 ? (
        <p className="text-muted-foreground">{t("imports.empty")}</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground">
              <tr className="border-b">
                <th scope="col" className="px-4 py-3 font-medium">{t("imports.startedAt")}</th>
                <th scope="col" className="px-4 py-3 font-medium">{t("imports.bundleFile")}</th>
                {STAT_KEYS.map((key) => (
                  <th key={key} scope="col" className="px-4 py-3 text-right font-medium">{t(`imports.${key}`)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {runs.map((run) => (
                <tr key={run.id} className="border-b last:border-0">
                  <td className="whitespace-nowrap px-4 py-3">{formatTime.format(run.startedAt)}</td>
                  <td className="break-all px-4 py-3 font-mono text-xs">{run.bundleFile}</td>
                  {STAT_KEYS.map((key) => (
                    <td key={key} className="px-4 py-3 text-right tabular-nums">{run.stats?.[key] ?? "–"}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
