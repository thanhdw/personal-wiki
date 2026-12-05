"use client";

import { useEffect, useId, useState } from "react";
import { useTheme } from "next-themes";
import { t } from "@/lib/messages";

type RenderState = { status: "pending" } | { status: "done"; svg: string } | { status: "failed" };

/**
 * Draws a Mermaid diagram in the browser; shows the source until it is drawn or when drawing fails.
 * Why: mermaid needs the DOM and is large, so it is imported only on pages that have a diagram.
 */
export function MermaidDiagram({ chart }: { chart: string }) {
  const { resolvedTheme } = useTheme();
  const diagramId = `mermaid-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [state, setState] = useState<RenderState>({ status: "pending" });

  useEffect(() => {
    /* Why: before next-themes reads the theme it is undefined; drawing then would draw twice. */
    if (resolvedTheme === undefined) return;
    let isCancelled = false;
    (async () => {
      const { default: mermaid } = await import("mermaid");
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: "strict",
        suppressErrorRendering: true,
        theme: resolvedTheme === "dark" ? "dark" : "default",
      });
      const { svg } = await mermaid.render(diagramId, chart);
      if (!isCancelled) setState({ status: "done", svg });
    })().catch(() => {
      if (!isCancelled) setState({ status: "failed" });
    });
    return () => {
      isCancelled = true;
    };
  }, [chart, diagramId, resolvedTheme]);

  if (state.status === "done") {
    return (
      <figure
        data-mermaid
        className="my-6 flex justify-center overflow-x-auto rounded-xl border bg-card p-4"
        /* Why: mermaid returns SVG markup; securityLevel "strict" runs it through DOMPurify before we get it. */
        dangerouslySetInnerHTML={{ __html: state.svg }}
      />
    );
  }
  return (
    <figure data-mermaid className="my-6 overflow-x-auto rounded-xl border bg-card p-4">
      {state.status === "failed" && <figcaption className="mb-2 text-sm text-destructive">{t("article.diagramError")}</figcaption>}
      <pre className="text-sm text-muted-foreground">{chart}</pre>
    </figure>
  );
}
