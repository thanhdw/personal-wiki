import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { t } from "@/lib/messages";

type EntryCardProps = {
  batchLabel: string;
  periodYear: number | null;
  originalText: string;
  editedText: string | null;
  subject?: { slug: string; name: string };
  section?: string;
};

/** Shows one entry. Rule: an edited entry shows the edited text first and keeps the original one click away. */
export function EntryCard({ batchLabel, periodYear, originalText, editedText, subject, section }: EntryCardProps) {
  return (
    <Card className="[--card-spacing:--spacing(5)]">
      <CardContent className="space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {subject && (
            <Link href={`/subjects/${subject.slug}`} className="font-medium text-foreground hover:underline">
              {subject.name}
            </Link>
          )}
          {section && <Badge variant="secondary">{t(`section.${section}`)}</Badge>}
          {periodYear && <Badge variant="outline">{periodYear}</Badge>}
          <span>{batchLabel}</span>
          {editedText && <Badge>{t("subject.edited")}</Badge>}
        </div>
        <p className="whitespace-pre-line text-base leading-7">{editedText ?? originalText}</p>
        {editedText && (
          <details className="text-sm">
            <summary className="cursor-pointer text-muted-foreground">{t("subject.showOriginal")}</summary>
            <p className="mt-2 whitespace-pre-line border-l-2 pl-3 text-muted-foreground">{originalText}</p>
          </details>
        )}
      </CardContent>
    </Card>
  );
}
