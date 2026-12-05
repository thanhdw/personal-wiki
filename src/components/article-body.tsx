import type { Element } from "hast";
import Link from "next/link";
import ReactMarkdown, { type Components } from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkDirective from "remark-directive";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import type { PluggableList } from "unified";
import { MermaidDiagram } from "@/components/mermaid-diagram";
import { t } from "@/lib/messages";
import { type CalloutType, remarkDirectives } from "@/lib/remark-directives";
import { remarkSubjectLinks } from "@/lib/remark-subject-links";

const CALLOUT_STYLES: Record<CalloutType, string> = {
  note: "border-primary/60 bg-secondary/40",
  tip: "border-emerald-500/60 bg-emerald-500/10",
  warning: "border-amber-500/70 bg-amber-500/10",
};

/** Returns the code element inside a `<pre>` and its language classes, or null for other content. */
function codeChild(pre: Element | undefined): { code: Element; classes: string[] } | null {
  const code = pre?.children.find((child): child is Element => child.type === "element" && child.tagName === "code");
  if (!code) return null;
  const className = code.properties.className;
  return { code, classes: Array.isArray(className) ? className.map(String) : [] };
}

/* Why: hProperties set by a remark plugin keep their HTML name ("data-x"); parsed HTML would use "dataX". */
function dataAttribute(node: Element | undefined, name: string): string | undefined {
  const camel = name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
  const value = node?.properties[name] ?? node?.properties[camel];
  return value === undefined || value === null ? undefined : String(value);
}

function textOf(node: Element): string {
  return node.children.map((child) => (child.type === "text" ? child.value : child.type === "element" ? textOf(child) : "")).join("");
}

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
  pre: ({ node, children }) => {
    const found = codeChild(node);
    if (found?.classes.includes("language-mermaid")) return <MermaidDiagram chart={textOf(found.code).trim()} />;
    return <pre className="my-6 overflow-x-auto rounded-xl border bg-card p-4 text-sm">{children}</pre>;
  },
  aside: ({ node, children }) => {
    const requested = dataAttribute(node, "data-callout") ?? "";
    const type: CalloutType = requested in CALLOUT_STYLES ? (requested as CalloutType) : "note";
    const title = dataAttribute(node, "data-title");
    return (
      <aside data-callout={type} className={`my-6 rounded-xl border-l-4 px-4 py-1 ${CALLOUT_STYLES[type]}`}>
        <p className="mt-3 mb-0 text-sm font-semibold">{title ?? t(`callout.${type}`)}</p>
        {children}
      </aside>
    );
  },
  div: ({ node, children, ...props }) => {
    const directive = dataAttribute(node, "data-directive-error");
    if (directive === undefined) return <div {...props}>{children}</div>;
    return (
      <div data-directive-error={directive} className="my-4 rounded-lg border border-dashed border-destructive/60 px-3 py-2 text-sm text-destructive">
        {t("article.directiveError")} <code>::{directive}</code>
        {children}
      </div>
    );
  },
};

const remarkPlugins: PluggableList = [remarkGfm, [remarkMath, { singleDollarTextMath: false }], remarkDirective, remarkDirectives, remarkSubjectLinks];

/**
 * Renders article Markdown with diagrams, math and callouts.
 * Rule: math only between `$$`, because posts write amounts like "50$" or "$6k"; a literal "$$" must be escaped.
 * Note: raw HTML in the source is not rendered; [[slug|text]] becomes a subject link.
 */
export function ArticleBody({ markdown }: { markdown: string }) {
  return (
    <ReactMarkdown remarkPlugins={remarkPlugins} rehypePlugins={[rehypeKatex]} components={components}>
      {markdown}
    </ReactMarkdown>
  );
}
