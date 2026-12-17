import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DomTestController } from "@voloux/test-utils";

import {
  RichTextClipboardParser,
  RichTextClipboardSerializer,
  RichTextMarkdownParser,
  RichTextMarkdownSerializer,
} from "../../../../dist/core/rich-text/index.js";

function parseHtml(html: string): string {
  const environment = DomTestController.createDomEnv();
  try {
    const parsed = new environment.window.DOMParser().parseFromString(html, "text/html");
    return RichTextMarkdownSerializer.serialize(RichTextClipboardParser.fromHtml(parsed.body));
  } finally {
    environment.dispose();
  }
}

await describe("RichTextClipboardParser", async () => {
  await it("keeps supported formatting from pasted HTML", () => {
    assert.equal(
      parseHtml(
        "<h2>Title</h2><p><strong>Bold</strong> and <em>italic</em> and <a href='https://x.com'>link</a></p>",
      ),
      "## Title\n\n**Bold** and *italic* and [link](https://x.com)",
    );
  });

  await it("converts nested lists and task checkboxes", () => {
    assert.equal(
      parseHtml(
        "<ul><li>one<ul><li>nested</li></ul></li><li><input type='checkbox' checked>done</li></ul>",
      ),
      "- one\n    - nested\n- [x] done",
    );
  });

  await it("ignores Google Docs wrapper bold and drops scripts and unsafe links", () => {
    const scheme = ["java", "script:"].join("");
    const markdown = parseHtml(
      `<b style='font-weight:normal' id='docs-internal-guid-1'><span>plain</span></b><script>alert(1)</script><a href='${scheme}alert(1)'>bad</a>`,
    );
    assert.equal(markdown.includes("**"), false);
    assert.equal(markdown.includes("alert"), false);
    assert.equal(markdown.includes(scheme), false);
  });

  await it("treats Markdown-looking plain text as Markdown unless pasted as plain text", () => {
    const rich = RichTextMarkdownSerializer.serialize(
      RichTextClipboardParser.fromPlainText("# Title\n\n- item"),
    );
    assert.equal(rich, "# Title\n\n- item");
    const plain = RichTextClipboardParser.fromPlainText("# Title", false);
    assert.equal(plain.blocks[0]?.type, "paragraph");
  });
});

await describe("RichTextClipboardSerializer", async () => {
  await it("round-trips fragments through the native JSON format", () => {
    const fragment = RichTextMarkdownParser.parse("**Bold** text\n\n- [ ] task");
    const restored = RichTextClipboardSerializer.fromJson(
      RichTextClipboardSerializer.toJson(fragment),
    );
    assert.notEqual(restored, null);
    assert.equal(
      RichTextMarkdownSerializer.serialize(restored ?? fragment),
      RichTextMarkdownSerializer.serialize(fragment),
    );
    assert.equal(RichTextClipboardSerializer.fromJson('{"not":"valid"}'), null);
  });

  await it("writes plain text and escaped HTML", () => {
    const fragment = RichTextMarkdownParser.parse("1. <b>x</b> & y");
    assert.equal(RichTextClipboardSerializer.toPlainText(fragment), "1. x & y");
    assert.equal(RichTextClipboardSerializer.toHtml(fragment).includes("&amp;"), true);
  });
});
