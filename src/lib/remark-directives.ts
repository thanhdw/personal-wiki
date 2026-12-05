type DirectiveNode = {
  type: string;
  name?: string;
  value?: string;
  attributes?: Record<string, string | null | undefined> | null;
  children?: DirectiveNode[];
  position?: { start: { offset?: number }; end: { offset?: number } };
  data?: { hName?: string; hProperties?: Record<string, string>; directiveLabel?: boolean };
};

type SourceFile = { value: unknown };

const CALLOUT_TYPES = ["note", "tip", "warning"] as const;
export type CalloutType = (typeof CALLOUT_TYPES)[number];

/**
 * Remark plugin: turns the directives articles may use into HTML elements the renderer styles.
 * Rule: `:::callout[title]{type="note|tip|warning"}` → `<aside data-callout data-title>`; unknown type → note.
 * Rule: an inline `:name` is put back exactly as written, because posts write ratios like "PHP:Go".
 * Note: any other block directive becomes `<div data-directive-error>` so a typo stays visible.
 */
export function remarkDirectives() {
  return (tree: DirectiveNode, file: SourceFile) => {
    rewriteChildren(tree, String(file.value ?? ""));
  };
}

function rewriteChildren(node: DirectiveNode, source: string) {
  if (!node.children) return;
  const rewritten = node.children.flatMap((child) => {
    rewriteChildren(child, source);
    if (child.type === "textDirective") return [{ type: "text", value: sourceText(child, source) }];
    if (child.type === "containerDirective" && child.name === "callout") return [toCallout(child)];
    if (child.type === "containerDirective" || child.type === "leafDirective") return [toError(child)];
    return [child];
  });
  node.children = mergeAdjacentText(rewritten);
}

function toCallout(node: DirectiveNode): DirectiveNode {
  const requested = node.attributes?.type ?? "";
  const type = CALLOUT_TYPES.find((t) => t === requested) ?? "note";
  const label = node.children?.find((child) => child.data?.directiveLabel);
  const properties: Record<string, string> = { "data-callout": type };
  if (label) properties["data-title"] = plainText(label);
  return {
    ...node,
    children: node.children?.filter((child) => child !== label),
    data: { hName: "aside", hProperties: properties },
  };
}

function toError(node: DirectiveNode): DirectiveNode {
  return { ...node, data: { hName: "div", hProperties: { "data-directive-error": node.name ?? "" } } };
}

/* Why: the parser keeps only name, label and attributes; the source slice is the text as the post wrote it. */
function sourceText(node: DirectiveNode, source: string): string {
  const start = node.position?.start.offset;
  const end = node.position?.end.offset;
  if (start !== undefined && end !== undefined) return source.slice(start, end);
  return `:${node.name ?? ""}${node.children?.length ? `[${plainText(node)}]` : ""}`;
}

/* Why: [[slug|text]] is matched inside one text node; a restored directive must not split it. */
function mergeAdjacentText(nodes: DirectiveNode[]): DirectiveNode[] {
  return nodes.reduce<DirectiveNode[]>((merged, node) => {
    const previous = merged.at(-1);
    if (previous?.type === "text" && node.type === "text") {
      merged[merged.length - 1] = { type: "text", value: `${previous.value ?? ""}${node.value ?? ""}` };
    } else {
      merged.push(node);
    }
    return merged;
  }, []);
}

function plainText(node: DirectiveNode): string {
  return node.value ?? (node.children ?? []).map(plainText).join("");
}
