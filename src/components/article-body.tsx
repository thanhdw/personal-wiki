import Link from "next/link";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { remarkSubjectLinks } from "@/lib/remark-subject-links";

/* Why: no typography plugin in the project; each Markdown element gets the reading styles of template A here. */
const components: Components = {
  h2: ({ children }) => <h2 className="mt-10 mb-3 text-2xl font-semibold tracking-tight">{children}</h2>,
  h3: ({ children }) => <h3 className="mt-8 mb-2 text-xl font-semibold">{children}</h3>,
  p: ({ children }) => <p className="my-4 text-[1.0625rem] leading-8">{children}</p>,
  ul: ({ children }) => <ul className="my-4 list-disc space-y-2 pl-6 text-[1.0625rem] leading-8">{children}</ul>,
  ol: ({ children }) => <ol className="my-4 list-decimal space-y-2 pl-6 text-[1.0625rem] leading-8">{children}</ol>,
  blockquote: ({ children }) => (
    <blockquote className="my-6 border-l-4 border-primary/60 bg-secondary/40 py-1 pl-4 text-muted-foreground italic">{children}</blockquote>
  ),
  a: ({ href, children }) =>
    href?.startsWith("/") ? (
      <Link href={href} className="font-medium text-primary underline-offset-4 hover:underline">{children}</Link>
    ) : (
      <a href={href} className="font-medium text-primary underline-offset-4 hover:underline" rel="noopener noreferrer">{children}</a>
    ),
  table: ({ children }) => (
    <div className="my-6 overflow-x-auto rounded-xl border bg-card">
      <table className="w-full text-sm">{children}</table>
    </div>
  ),
  th: ({ children }) => <th scope="col" className="border-b px-4 py-2.5 text-left font-medium text-muted-foreground">{children}</th>,
  td: ({ children }) => <td className="border-b px-4 py-2.5 align-top">{children}</td>,
  strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
};

/** Renders article Markdown. Note: raw HTML in the source is not rendered; [[slug|text]] becomes a subject link. */
export function ArticleBody({ markdown }: { markdown: string }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm, remarkSubjectLinks]} components={components}>
      {markdown}
    </ReactMarkdown>
  );
}
