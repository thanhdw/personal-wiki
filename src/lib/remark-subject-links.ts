type MdNode = { type: string; value?: string; url?: string; children?: MdNode[] };

/* Why: [[slug]] or [[slug|text]]; slugs are lowercase words joined by hyphens. */
const SUBJECT_LINK = /\[\[([a-z0-9]+(?:-[a-z0-9]+)*)(?:\|([^\]]+))?\]\]/g;

/** Remark plugin: turns [[subject-slug|text]] in article text into links to subject pages. */
export function remarkSubjectLinks() {
  return (tree: MdNode) => {
    replaceInChildren(tree);
  };
}

function replaceInChildren(node: MdNode) {
  if (!node.children) return;
  node.children = node.children.flatMap((child) => {
    if (child.type === "text") return splitText(child.value ?? "");
    if (child.type !== "link") replaceInChildren(child);
    return [child];
  });
}

function splitText(value: string): MdNode[] {
  const nodes: MdNode[] = [];
  let last = 0;
  for (const match of value.matchAll(SUBJECT_LINK)) {
    const [whole, slug, text] = match;
    if (match.index > last) nodes.push({ type: "text", value: value.slice(last, match.index) });
    nodes.push({ type: "link", url: `/subjects/${slug}`, children: [{ type: "text", value: text ?? slug }] });
    last = match.index + whole.length;
  }
  if (last < value.length) nodes.push({ type: "text", value: value.slice(last) });
  return nodes;
}
