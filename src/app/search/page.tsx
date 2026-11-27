import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { db } from "@/db/client";
import { listDomains, listYears } from "@/db/queries/browse";
import { type SearchHit, searchEntries, searchSubjects } from "@/db/queries/search";
import { sections } from "@/import/bundle-schema";
import { t } from "@/lib/messages";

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

export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const q = single(params.q);
  const filters = { domain: single(params.domain), section: single(params.section), year: single(params.year) };

  const [domains, years, subjects, hits] = await Promise.all([
    listDomains(db),
    listYears(db),
    searchSubjects(db, q),
    searchEntries(db, q, {
      domain: filters.domain || undefined,
      section: filters.section || undefined,
      year: Number(filters.year) || undefined,
    }),
  ]);
  const selectClass = "h-8 rounded-lg border bg-background px-2 text-sm";

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">{t("search.title")}{q && `: “${q}”`}</h1>

      <form className="flex flex-wrap gap-2" action="/search">
        <input type="hidden" name="q" value={q} />
        <select name="domain" defaultValue={filters.domain} className={selectClass}>
          <option value="">{t("filter.allDomains")}</option>
          {domains.filter((d) => d.parentSlug).map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}
        </select>
        <select name="section" defaultValue={filters.section} className={selectClass}>
          <option value="">{t("filter.allSections")}</option>
          {sections.map((s) => <option key={s} value={s}>{t(`section.${s}`)}</option>)}
        </select>
        <select name="year" defaultValue={filters.year} className={selectClass}>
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
          <h2 className="text-sm font-medium text-muted-foreground">{t("search.hits")} ({hits.length})</h2>
          {hits.length === 0 && <p className="text-muted-foreground">{t("search.empty")}</p>}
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
                    {/* Why: snippet is HTML-escaped by highlightSnippet; only <mark> tags are added. */}
                    <p className="whitespace-pre-line text-sm [&_mark]:rounded [&_mark]:bg-yellow-200 [&_mark]:px-0.5 dark:[&_mark]:bg-yellow-700 dark:[&_mark]:text-foreground"
                      dangerouslySetInnerHTML={{ __html: hit.snippet }} />
                  </CardContent>
                </Card>
              ))}
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
