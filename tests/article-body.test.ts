import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ArticleBody } from "@/components/article-body";

const render = (markdown: string) => renderToStaticMarkup(createElement(ArticleBody, { markdown }));

test("ArticleBody renders $$...$$ as KaTeX math", () => {
  const html = render("Lương net $$N = G - T$$ mỗi tháng.\n\n$$\nG = B \\times 1.1\n$$");
  assert.match(html, /class="katex"/);
  assert.match(html, /class="katex-display"/);
});

test("ArticleBody keeps single dollar amounts as plain text", () => {
  const html = render("Offer 50$ một giờ, sau đó $6k mỗi tháng.");
  assert.doesNotMatch(html, /katex/);
  assert.match(html, /Offer 50\$ một giờ, sau đó \$6k mỗi tháng\./);
});

test("ArticleBody turns a callout block into an aside with its type", () => {
  const html = render(':::callout{type="warning"}\nKhông chia sẻ payslip.\n:::');
  assert.match(html, /<aside[^>]*data-callout="warning"/);
  assert.match(html, /Không chia sẻ payslip\./);
});

test("ArticleBody falls back to a note callout for an unknown callout type", () => {
  assert.match(render(':::callout{type="party"}\nA\n:::'), /data-callout="note"/);
});

test("ArticleBody keeps text that only looks like a directive", () => {
  const html = render("Tỉ lệ stack BE PHP:Go khoảng 6:4.");
  assert.match(html, /Tỉ lệ stack BE PHP:Go khoảng 6:4\./);
});

test("ArticleBody keeps a subject link whose text contains a colon", () => {
  assert.match(render("Xem [[globex|Globex Java:Spring]]."), /<a[^>]*href="\/subjects\/globex"[^>]*>Globex Java:Spring<\/a>/);
});

test("ArticleBody puts back look-alike directive text exactly as written", () => {
  assert.match(render("cấu hình key:value{a=1} và PHP:Go[**hot**]"), /cấu hình key:value\{a=1\} và PHP:Go\[\*\*hot\*\*\]/);
});

test("ArticleBody uses a callout label as its title", () => {
  const html = render(':::callout[Đừng gửi payslip]{type="warning"}\nNội dung.\n:::');
  assert.match(html, /<aside[^>]*><p[^>]*>Đừng gửi payslip<\/p>/);
  assert.equal(html.match(/Đừng gửi payslip/g)?.length, 1);
});

test("ArticleBody marks an unknown block directive instead of dropping it", () => {
  const html = render("::chart{data=\"x\"}");
  assert.match(html, /data-directive-error="chart"/);
});

test("ArticleBody hands a mermaid block to the diagram component and shows its source until it renders", () => {
  const html = render("```mermaid\ngraph LR\n  A --> B\n```");
  assert.match(html, /data-mermaid/);
  assert.match(html, /graph LR/);
  assert.doesNotMatch(html, /language-mermaid/);
});

test("ArticleBody still renders tables and subject links", () => {
  const html = render("| A | B |\n|---|---|\n| 1 | 2 |\n\nXem [[globex|Globex]].");
  assert.match(html, /<table/);
  assert.match(html, /href="\/subjects\/globex"/);
});
