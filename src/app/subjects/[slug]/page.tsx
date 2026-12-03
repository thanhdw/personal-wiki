import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleCard } from "@/components/article-card";
import { EntryCard } from "@/components/entry-card";
import { SalaryChart } from "@/components/salary-chart";
import { SalaryTable } from "@/components/salary-table";
import { Pagination } from "@/components/pagination";
import { Badge } from "@/components/ui/badge";
import { db } from "@/db/client";
import { listSubjectArticles, listSubjectMonthlyVndSalaries } from "@/db/queries/articles";
import { getSubject, relatedSubjects } from "@/db/queries/browse";
import { countPendingEntries } from "@/db/queries/reviews";
import { t } from "@/lib/messages";
import { pageHref, paginate, parsePage } from "@/lib/pagination";
import { cn } from "@/lib/utils";

const TAB_SECTIONS = ["review", "interview", "content"] as const;
const ENTRIES_PER_PAGE = 20;

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

const single = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

export default async function SubjectPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: SearchParams }) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const [subject, related, articles, salaries, pendingCount] = await Promise.all([
    getSubject(db, slug),
    relatedSubjects(db, slug),
    listSubjectArticles(db, slug),
    listSubjectMonthlyVndSalaries(db, slug),
    countPendingEntries(db, slug),
  ]);
  if (!subject) notFound();

  const path = `/subjects/${slug}`;
  const locations = subject.entries.filter((e) => e.section === "location");
  const tabs = TAB_SECTIONS
    .map((section) => ({ section, entries: subject.entries.filter((e) => e.section === section) }))
    .filter((tab) => tab.entries.length > 0);
  // Why: an unknown or empty ?tab= falls back to the first tab that has entries.
  const activeTab = tabs.find((tab) => tab.section === single(query.tab)) ?? tabs[0];
  const entryPage = activeTab && paginate(activeTab.entries, parsePage(single(query.page)), ENTRIES_PER_PAGE);

  return (
    <div className={cn("grid gap-10", related.length > 0 && "lg:grid-cols-[minmax(0,1fr)_15rem]")}>
    <div className="min-w-0 space-y-5">
      <div className="space-y-2">
        <Link href={`/domains/${subject.domain.slug}`} className="text-sm text-primary hover:underline">
          {subject.domain.name}
        </Link>
        <h1 className="flex flex-wrap items-center gap-2 text-3xl font-semibold tracking-tight sm:text-4xl">
          {subject.name}
          {subject.status === "unidentified" && <Badge variant="outline">{t("status.unidentified")}</Badge>}
        </h1>
        {subject.aliases.length > 0 && (
          <p className="text-sm text-muted-foreground">{t("subject.aliases")}: {subject.aliases.join(", ")}</p>
        )}
        {locations.length > 0 && (
          <p className="whitespace-pre-line text-sm">
            <span className="font-medium">{t("subject.locations")}: </span>
            {locations.map((e) => e.originalText).join(" · ")}
          </p>
        )}
      </div>

      {articles.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">{t("subject.articles")}</h2>
          {articles.map((a) => <ArticleCard key={a.slug} {...a} />)}
        </section>
      )}

      {salaries.length > 0 && (
        <section className="space-y-3">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold tracking-tight">{t("salary.chartTitle")}</h2>
            <p className="text-sm text-muted-foreground">{t("salary.chartNote")}</p>
          </div>
          <SalaryChart points={salaries} />
          <details>
            <summary className="cursor-pointer text-sm font-medium text-primary">{t("salary.showTable")}</summary>
            <div className="mt-3">
              <SalaryTable points={salaries} caption={t("salary.chartTitle")} />
            </div>
          </details>
        </section>
      )}

      {articles.length > 0 && activeTab && (
        <div className="flex flex-wrap items-baseline gap-x-3 pt-4">
          <h2 className="text-xl font-semibold tracking-tight">{t("subject.sourceEntries")}</h2>
          {pendingCount > 0 && (
            <span className="text-sm text-muted-foreground">{pendingCount} {t("subject.pendingEntries")}</span>
          )}
        </div>
      )}
      {!activeTab || !entryPage ? (
        <p className="text-muted-foreground">{t("subject.noEntries")}</p>
      ) : (
        <div className="space-y-4">
          <nav aria-label={t("subject.sections")} className="flex flex-wrap gap-1 border-b">
            {tabs.map((tab) => {
              const isActive = tab.section === activeTab.section;
              return (
                <Link
                  key={tab.section}
                  href={pageHref(path, { tab: tab.section === tabs[0].section ? "" : tab.section }, 1)}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "-mb-px border-b-2 px-3 py-2.5 text-sm",
                    isActive ? "border-primary font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  {t(`section.${tab.section}`)} <span className="font-normal text-muted-foreground">{tab.entries.length}</span>
                </Link>
              );
            })}
          </nav>
          {entryPage.items.map((e) => <EntryCard key={e.id} {...e} section={undefined} />)}
          <Pagination
            path={path}
            params={{ tab: activeTab.section === tabs[0].section ? "" : activeTab.section }}
            page={entryPage.page}
            pageCount={entryPage.pageCount}
            hasNext={entryPage.page < entryPage.pageCount}
          />
        </div>
      )}
    </div>
      {related.length > 0 && (
        <aside className="space-y-3">
          <h2 className="text-lg font-semibold">{t("subject.related")}</h2>
          <ul>
            {related.map((r) => (
              <li key={r.slug}>
                <Link href={`/subjects/${r.slug}`} className="flex justify-between gap-3 border-b py-2.5 text-sm hover:text-primary">
                  <span>{r.name}</span>
                  <span className="text-muted-foreground">{r.entryCount}</span>
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      )}
    </div>
  );
}
