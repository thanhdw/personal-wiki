import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { ArticleSummary } from "@/db/queries/articles";
import { t } from "@/lib/messages";
import { formatPeriod } from "@/lib/period";

export function ArticleCard({ slug, section, title, summary, periodFrom, periodTo, entryCount }: ArticleSummary) {
  const period = formatPeriod(periodFrom, periodTo);
  return (
    <Card className="[--card-spacing:--spacing(6)]">
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <Badge variant="secondary">{t(`section.${section}`)}</Badge>
          {period && <span>{period}</span>}
        </div>
        <h3 className="text-xl font-semibold leading-snug tracking-tight">
          <Link href={`/articles/${slug}`} className="hover:text-primary">{title}</Link>
        </h3>
        <p className="text-base leading-7 text-foreground/80">{summary}</p>
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
          <span>{t("article.mergedFrom")} {entryCount} {t("article.entries")}</span>
          <Link href={`/articles/${slug}`} className="font-semibold text-primary hover:underline">{t("article.readMore")}</Link>
        </div>
      </CardContent>
    </Card>
  );
}
