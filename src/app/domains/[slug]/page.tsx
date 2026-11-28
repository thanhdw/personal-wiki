import Link from "next/link";
import { notFound } from "next/navigation";
import { SubjectList } from "@/components/subject-list";
import { db } from "@/db/client";
import { listDomains, listSubjects } from "@/db/queries/browse";
import { t } from "@/lib/messages";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default async function DomainPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const sort = (await searchParams).sort === "name" ? "name" : "entries";
  const [domains, subjects] = await Promise.all([listDomains(db), listSubjects(db, slug, sort)]);
  const domain = domains.find((d) => d.slug === slug);
  if (!domain) notFound();
  const tabClass = (active: boolean) =>
    `rounded-md px-3 py-1 text-sm ${active ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-xl font-semibold">{domain.name} <span className="text-muted-foreground">({subjects.length})</span></h1>
        <nav className="flex gap-1">
          <Link href={`/domains/${slug}`} className={tabClass(sort === "entries")}>{t("domain.sortEntries")}</Link>
          <Link href={`/domains/${slug}?sort=name`} className={tabClass(sort === "name")}>{t("domain.sortName")}</Link>
        </nav>
      </div>
      <SubjectList subjects={subjects} />
    </div>
  );
}
