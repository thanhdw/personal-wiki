import Link from "next/link";
import { notFound } from "next/navigation";
import { EntryCard } from "@/components/entry-card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { db } from "@/db/client";
import { getSubject } from "@/db/queries/browse";
import { t } from "@/lib/messages";

const TAB_SECTIONS = ["review", "interview", "content"] as const;

export default async function SubjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const subject = await getSubject(db, slug);
  if (!subject) notFound();

  const locations = subject.entries.filter((e) => e.section === "location");
  const tabs = TAB_SECTIONS
    .map((section) => ({ section, entries: subject.entries.filter((e) => e.section === section) }))
    .filter((tab) => tab.entries.length > 0);

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Link href={`/domains/${subject.domain.slug}`} className="text-sm text-muted-foreground hover:underline">
          {subject.domain.name}
        </Link>
        <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold">
          {subject.name}
          {subject.status === "unidentified" && <Badge variant="outline">{t("status.unidentified")}</Badge>}
        </h1>
        {subject.aliases.length > 0 && (
          <p className="text-sm text-muted-foreground">{t("subject.aliases")}: {subject.aliases.join(", ")}</p>
        )}
        {locations.length > 0 && (
          <p className="whitespace-pre-line text-sm">
            <span className="font-medium">{t("subject.locations")}: </span>
            {locations.map((e) => e.editedText ?? e.originalText).join(" · ")}
          </p>
        )}
      </div>

      {tabs.length === 0 ? (
        <p className="text-muted-foreground">{t("subject.noEntries")}</p>
      ) : (
        <Tabs defaultValue={tabs[0].section}>
          <TabsList>
            {tabs.map((tab) => (
              <TabsTrigger key={tab.section} value={tab.section}>
                {t(`section.${tab.section}`)} ({tab.entries.length})
              </TabsTrigger>
            ))}
          </TabsList>
          {tabs.map((tab) => (
            <TabsContent key={tab.section} value={tab.section} className="space-y-3 pt-2">
              {tab.entries.map((e) => <EntryCard key={e.id} {...e} section={undefined} />)}
            </TabsContent>
          ))}
        </Tabs>
      )}
    </div>
  );
}
