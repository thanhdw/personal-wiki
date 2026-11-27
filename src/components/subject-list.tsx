import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { t } from "@/lib/messages";

type SubjectRow = { slug: string; name: string; status?: string; entryCount: number };

export function SubjectList({ subjects }: { subjects: SubjectRow[] }) {
  return (
    <ul className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
      {subjects.map((s) => (
        <li key={s.slug}>
          <Link href={`/subjects/${s.slug}`} className="flex items-center justify-between gap-2 rounded-md px-3 py-2 text-sm hover:bg-muted">
            <span className="flex items-center gap-2">
              {s.name}
              {s.status === "unidentified" && <Badge variant="outline">{t("status.unidentified")}</Badge>}
            </span>
            <span className="text-muted-foreground">{s.entryCount}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
