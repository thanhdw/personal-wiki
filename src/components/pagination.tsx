import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { t } from "@/lib/messages";
import { pageHref } from "@/lib/pagination";

type PaginationProps = {
  path: string;
  params: Record<string, string>;
  page: number;
  hasNext: boolean;
  /** Known only when the whole list is loaded; search pages leave it out. */
  pageCount?: number;
};

export function Pagination({ path, params, page, hasNext, pageCount }: PaginationProps) {
  if (page === 1 && !hasNext) return null;
  const linkClass = cn(buttonVariants({ variant: "outline" }), "h-11 rounded-full px-5");

  return (
    <nav aria-label={t("pagination.label")} className="flex items-center justify-between gap-2">
      {page > 1 ? (
        <Link href={pageHref(path, params, page - 1)} className={linkClass} rel="prev">{t("pagination.previous")}</Link>
      ) : <span />}
      <span className="text-sm text-muted-foreground">
        {t("pagination.page")} {page}{pageCount ? ` / ${pageCount}` : ""}
      </span>
      {hasNext ? (
        <Link href={pageHref(path, params, page + 1)} className={linkClass} rel="next">{t("pagination.next")}</Link>
      ) : <span />}
    </nav>
  );
}
