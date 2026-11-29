import assert from "node:assert/strict";
import { test } from "node:test";
import { remarkSubjectLinks } from "@/lib/remark-subject-links";

const paragraph = (value: string) => ({ type: "root", children: [{ type: "paragraph", children: [{ type: "text", value }] }] });
const transform = (tree: ReturnType<typeof paragraph>) => {
  remarkSubjectLinks()(tree);
  return tree.children[0].children;
};

test("remarkSubjectLinks turns [[slug|text]] into a link to the subject page", () => {
  assert.deepEqual(transform(paragraph("So với [[globex|Globex]] thì cao hơn")), [
    { type: "text", value: "So với " },
    { type: "link", url: "/subjects/globex", children: [{ type: "text", value: "Globex" }] },
    { type: "text", value: " thì cao hơn" },
  ]);
});

test("remarkSubjectLinks uses the slug as text when no text is given", () => {
  assert.deepEqual(transform(paragraph("[[acme-software]]")), [
    { type: "link", url: "/subjects/acme-software", children: [{ type: "text", value: "acme-software" }] },
  ]);
});

test("remarkSubjectLinks leaves code and text without links unchanged", () => {
  const tree = { type: "root", children: [{ type: "inlineCode", value: "[[globex]]" }, { type: "text", value: "không có link" }] };
  remarkSubjectLinks()(tree);
  assert.deepEqual(tree.children, [{ type: "inlineCode", value: "[[globex]]" }, { type: "text", value: "không có link" }]);
});
