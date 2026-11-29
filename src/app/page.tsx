import Link from "next/link";
import { connection } from "next/server";
import { EntryCard } from "@/components/entry-card";
import { SearchBox } from "@/components/search-box";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { db } from "@/db/client";
import { latestEntries, listDomains } from "@/db/queries/browse";
import { t } from "@/lib/messages";

export default async function HomePage() {
  await connection();
  const [domains, latest] = await Promise.all([listDomains(db), latestEntries(db, 20)]);
  const leafDomains = domains.filter((d) => d.parentSlug !== null);

  return (
    <div className="space-y-8">
      <section className="space-y-3 py-4">
        <h1 className="text-3xl font-semibold tracking-tight">{t("app.name")}</h1>
        <SearchBox label={t("search.label")} placeholder={t("search.placeholder")} inputClassName="h-12 text-base md:text-base" />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{t("home.domains")}</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {leafDomains.map((d) => (
            <Link key={d.slug} href={`/domains/${d.slug}`}>
              <Card className="h-full transition-colors hover:bg-muted/50">
                <CardHeader>
                  <CardTitle>{d.name}</CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground">
                  {d.subjectCount} {t("home.subjects")}
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{t("home.latest")}</h2>
        <div className="space-y-3">
          {latest.map((e) => (
            <EntryCard key={e.id} {...e} section={e.section} subject={{ slug: e.subjectSlug, name: e.subjectName }} />
          ))}
        </div>
      </section>
    </div>
  );
}
