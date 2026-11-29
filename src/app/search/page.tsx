import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Snippet } from "@/components/snippet";
import { Card, CardContent } from "@/components/ui/card";
import { db } from "@/db/client";
import { listDomains, listYears } from "@/db/queries/browse";
import { ENTRY_SEARCH_LIMIT, type SearchHit, searchEntries, searchSubjects } from "@/db/queries/search";
import { sections } from "@/import/bundle-schema";
import { t } from "@/lib/messages";
import { pageHref, parsePage } from "@/lib/pagination";
import { Pagination } from "@/components/pagination";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

const single = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

function groupBySubject(hits: SearchHit[]) {
  const groups = new Map<string, { name: string; hits: SearchHit[] }>();
  for (const hit of hits) {
    const group = groups.get(hit.subjectSlug) ?? { name: hit.subjectName, hits: [] };
    group.hits.push(hit);
    groups.set(hit.subjectSlug, group);
  }
  return [...groups];
}

/** Rule: the total is unknown, so later pages show the position of the window, not a count. */
function hitSummary(hitCount: number, page: number, hasMore: boolean) {
  if (hitCount === 0) return page > 1 ? t("search.pastEnd") : t("search.empty");
  if (page === 1 && !hasMore) return `${hitCount} ${t("search.hitCount")}`;
  const from = (page - 1) * ENTRY_SEARCH_LIMIT + 1;
  return `${t("search.hits")} ${from}–${from + hitCount - 1}`;
}

export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const q = single(params.q).trim();
  const filters = { domain: single(params.domain), section: single(params.section), year: single(params.year) };
  const page = parsePage(single(params.page));

  const [domains, years, subjects, fetchedHits] = await Promise.all([
    listDomains(db),
    listYears(db),
    searchSubjects(db, q),
    searchEntries(db, q, {
      domain: filters.domain || undefined,
      section: filters.section || undefined,
      year: Number(filters.year) || undefined,
    }, { limit: ENTRY_SEARCH_LIMIT + 1, offset: (page - 1) * ENTRY_SEARCH_LIMIT }),
  ]);
  // Why: one extra row tells whether more matches exist than the page shows.
  const hasMore = fetchedHits.length > ENTRY_SEARCH_LIMIT;
  const hits = fetchedHits.slice(0, ENTRY_SEARCH_LIMIT);
  const selectClass = "h-8 rounded-lg border bg-background px-2 text-sm";

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">{t("search.title")}{q && `: “${q}”`}</h1>

      <form className="flex flex-wrap gap-2" action="/search">
        <input type="hidden" name="q" value={q} />
        <label className="sr-only" htmlFor="filter-domain">{t("filter.domain")}</label>
        <select id="filter-domain" name="domain" defaultValue={filters.domain} className={selectClass}>
          <option value="">{t("filter.allDomains")}</option>
          {domains.filter((d) => d.parentSlug).map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}
        </select>
        <label className="sr-only" htmlFor="filter-section">{t("filter.section")}</label>
        <select id="filter-section" name="section" defaultValue={filters.section} className={selectClass}>
          <option value="">{t("filter.allSections")}</option>
          {sections.map((s) => <option key={s} value={s}>{t(`section.${s}`)}</option>)}
        </select>
        <label className="sr-only" htmlFor="filter-year">{t("filter.year")}</label>
        <select id="filter-year" name="year" defaultValue={filters.year} className={selectClass}>
          <option value="">{t("filter.allYears")}</option>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <Button type="submit" size="sm">{t("filter.apply")}</Button>
      </form>

      {!q && <p className="text-muted-foreground">{t("search.hint")}</p>}

      {subjects.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-medium text-muted-foreground">{t("search.subjects")}</h2>
          <div className="flex flex-wrap gap-2">
            {subjects.map((s) => (
              <Link key={s.slug} href={`/subjects/${s.slug}`}>
                <Badge variant="outline" className="h-7 px-3 text-sm">{s.name} · {s.entryCount}</Badge>
              </Link>
            ))}
          </div>
        </section>
      )}

      {q && (
        <section className="space-y-4">
          <h2 className="text-sm font-medium text-muted-foreground">{t("search.hits")}</h2>
          <p role="status" className="text-sm text-muted-foreground">
            {hitSummary(hits.length, page, hasMore)}
          </p>
          {hits.length === 0 && page > 1 && (
            <Link href={pageHref("/search", { q, ...filters }, 1)} className="text-sm text-primary hover:underline">
              {t("search.firstPage")}
            </Link>
          )}
          {groupBySubject(hits).map(([slug, group]) => (
            <div key={slug} className="space-y-2">
              <Link href={`/subjects/${slug}`} className="font-medium hover:underline">{group.name}</Link>
              {group.hits.map((hit) => (
                <Card key={hit.entryId} size="sm">
                  <CardContent className="space-y-1">
                    <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                      <Badge variant="secondary">{t(`section.${hit.section}`)}</Badge>
                      {hit.periodYear && <Badge variant="outline">{hit.periodYear}</Badge>}
                      <span>{hit.batchLabel}</span>
                    </div>
                    <Snippet segments={hit.snippet} />
                  </CardContent>
                </Card>
              ))}
            </div>
          ))}
          {hits.length > 0 && <Pagination path="/search" params={{ q, ...filters }} page={page} hasNext={hasMore} />}
        </section>
      )}
    </div>
  );
}
