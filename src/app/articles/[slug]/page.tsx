import type { Metadata } from "next";
import "katex/dist/katex.min.css";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleBody } from "@/components/article-body";
import { EntryCard } from "@/components/entry-card";
import { SalaryTable } from "@/components/salary-table";
import { db } from "@/db/client";
import { getArticle } from "@/db/queries/articles";
import { t } from "@/lib/messages";
import { formatPeriod } from "@/lib/period";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const article = await getArticle(db, (await params).slug);
  return { title: article ? `${article.title} · ${t("app.name")}` : t("app.name") };
}

export default async function ArticlePage({ params }: { params: Params }) {
  const article = await getArticle(db, (await params).slug);
  if (!article) notFound();
  const period = formatPeriod(article.periodFrom, article.periodTo);

  return (
    <article className="mx-auto max-w-3xl space-y-6">
      <nav aria-label={t("article.breadcrumb")} className="flex flex-wrap gap-2 text-sm text-muted-foreground">
        <Link href={`/subjects/${article.subject.slug}`} className="text-primary hover:underline">{article.subject.name}</Link>
        <span aria-hidden="true">/</span>
        <span>{t(`section.${article.section}`)}</span>
      </nav>

      <header className="space-y-3">
        <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{article.title}</h1>
        <p className="text-lg leading-8 text-foreground/80">{article.summary}</p>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span>{t("article.mergedFrom")} {article.entries.length} {t("article.entries")}</span>
          {period && <span>{period}</span>}
        </p>
      </header>

      <div className="border-t pt-2">
        <ArticleBody markdown={article.bodyMd} />
      </div>

      {article.salaryPoints.length > 0 && <SalaryTable points={article.salaryPoints} caption={t("salary.tableTitle")} />}

      <details className="rounded-xl border bg-card p-4">
        <summary className="cursor-pointer font-medium">
          {article.entries.length} {t("article.sources")}
        </summary>
        <div className="mt-4 space-y-3">
          {article.entries.map((e) => <EntryCard key={e.id} {...e} section={undefined} />)}
        </div>
      </details>
    </article>
  );
}
