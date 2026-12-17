import { RichTextBlockFactory } from "./rich_text_block_factory.js";
import { RichTextInlineEngine } from "./rich_text_inline_engine.js";
import { RichTextLinkSanitizer } from "./rich_text_link_sanitizer.js";
import { RichTextListNumbering } from "./rich_text_list_numbering.js";

import type { RichTextBlock } from "../types/rich_text_block.js";
import type { RichTextBlockType } from "../types/rich_text_block_type.js";
import type { RichTextDocument } from "../types/rich_text_document.js";
import type { RichTextMark } from "../types/rich_text_mark.js";
import type { RichTextSpan } from "../types/rich_text_span.js";

/**
 * Writes fragments to the three clipboard flavors the editor publishes on copy and cut: semantic
 * HTML for other rich editors, plain text for text fields, and a lossless JSON payload (validated
 * on read) for pasting back into Voloux editors.
 */
export class RichTextClipboardSerializer {
  static readonly MIME_TYPE = "application/x-voloux-rich-text";

  static readonly #BLOCK_TYPES: readonly RichTextBlockType[] = [
    "paragraph",
    "heading1",
    "heading2",
    "heading3",
    "bullet",
    "ordered",
    "task",
    "quote",
    "code",
    "divider",
  ];
  static readonly #MARKS: readonly RichTextMark[] = [
    "bold",
    "italic",
    "underline",
    "strike",
    "code",
  ];
  static readonly #TAGS: Readonly<Record<RichTextMark, string>> = {
    bold: "strong",
    italic: "em",
    underline: "u",
    strike: "s",
    code: "code",
  };

  static toPlainText(document: RichTextDocument): string {
    const numbers = RichTextListNumbering.compute(document);
    return document.blocks
      .map((block, index) => RichTextClipboardSerializer.#plainLine(block, numbers[index] ?? 1))
      .join("\n");
  }

  static #plainLine(block: RichTextBlock, number: number): string {
    const text = RichTextBlockFactory.textOf(block);
    const indent = "  ".repeat(block.indent);
    switch (block.type) {
      case "divider": {
        return "---";
      }
      case "bullet": {
        return `${indent}• ${text}`;
      }
      case "ordered": {
        return `${indent}${String(number)}. ${text}`;
      }
      case "task": {
        return `${indent}${block.checked ? "☑" : "☐"} ${text}`;
      }
      case "paragraph":
      case "heading1":
      case "heading2":
      case "heading3":
      case "quote":
      case "code": {
        return text;
      }
    }
  }

  static escapeHtml(text: string): string {
    return text
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  static toHtml(document: RichTextDocument): string {
    let html = "";
    const openLists: Array<{ readonly tag: string; readonly indent: number }> = [];
    const closeListsTo = (depth: number): void => {
      while (openLists.length > depth) {
        const list = openLists.pop();
        if (list !== undefined) {
          html += `</li></${list.tag}>`;
        }
      }
    };
    for (const block of document.blocks) {
      if (!RichTextBlockFactory.isList(block.type)) {
        closeListsTo(0);
        html += RichTextClipboardSerializer.#blockHtml(block);
        continue;
      }
      const tag = block.type === "ordered" ? "ol" : "ul";
      closeListsTo(block.indent + 1);
      const top = openLists.at(-1);
      if (top !== undefined && top.indent === block.indent && top.tag !== tag) {
        closeListsTo(block.indent);
      }
      const current = openLists.at(-1);
      if (current?.indent === block.indent) {
        html += "</li><li>";
      } else {
        while ((openLists.at(-1)?.indent ?? -1) < block.indent) {
          html += `<${tag}><li>`;
          openLists.push({ tag, indent: (openLists.at(-1)?.indent ?? -1) + 1 });
        }
      }
      if (block.type === "task") {
        html += `<input type="checkbox" disabled${block.checked ? " checked" : ""}> `;
      }
      html += RichTextClipboardSerializer.#inlineHtml(block.spans);
    }
    closeListsTo(0);
    return html;
  }

  static #blockHtml(block: RichTextBlock): string {
    const inline = RichTextClipboardSerializer.#inlineHtml(block.spans);
    switch (block.type) {
      case "paragraph": {
        return `<p>${inline.length > 0 ? inline : "<br>"}</p>`;
      }
      case "heading1": {
        return `<h1>${inline}</h1>`;
      }
      case "heading2": {
        return `<h2>${inline}</h2>`;
      }
      case "heading3": {
        return `<h3>${inline}</h3>`;
      }
      case "quote": {
        return `<blockquote><p>${inline}</p></blockquote>`;
      }
      case "code": {
        const language =
          block.language.length > 0
            ? ` class="language-${RichTextClipboardSerializer.escapeHtml(block.language)}"`
            : "";
        return `<pre><code${language}>${RichTextClipboardSerializer.escapeHtml(RichTextBlockFactory.textOf(block))}</code></pre>`;
      }
      case "divider": {
        return "<hr>";
      }
      case "bullet":
      case "ordered":
      case "task": {
        return `<p>${inline}</p>`;
      }
    }
  }

  static #inlineHtml(spans: readonly RichTextSpan[]): string {
    let html = "";
    for (const span of spans) {
      let content = RichTextClipboardSerializer.escapeHtml(span.text).replaceAll("\n", "<br>");
      for (const mark of span.marks.toReversed()) {
        const tag = RichTextClipboardSerializer.#TAGS[mark];
        content = `<${tag}>${content}</${tag}>`;
      }
      const href = RichTextLinkSanitizer.sanitize(span.link);
      if (href !== undefined) {
        content = `<a href="${RichTextClipboardSerializer.escapeHtml(href)}">${content}</a>`;
      }
      html += content;
    }
    return html;
  }

  static toJson(document: RichTextDocument): string {
    return JSON.stringify({
      version: 1,
      blocks: document.blocks.map((block) => ({
        type: block.type,
        indent: block.indent,
        checked: block.checked,
        language: block.language,
        spans: block.spans.map((span) =>
          span.link === undefined
            ? { text: span.text, marks: span.marks }
            : { text: span.text, marks: span.marks, link: span.link },
        ),
      })),
    });
  }

  /** Parses and strictly validates an internal clipboard payload; returns `null` if malformed. */
  static fromJson(payload: string): RichTextDocument | null {
    let parsed: unknown;
    try {
      parsed = JSON.parse(payload);
    } catch {
      return null;
    }
    if (typeof parsed !== "object" || parsed === null || !("blocks" in parsed)) {
      return null;
    }
    const rawBlocks: unknown = parsed.blocks;
    if (!Array.isArray(rawBlocks) || rawBlocks.length === 0 || rawBlocks.length > 10_000) {
      return null;
    }
    const blocks: RichTextBlock[] = [];
    for (const rawBlock of rawBlocks) {
      const block = RichTextClipboardSerializer.#parseBlock(rawBlock);
      if (block === null) {
        return null;
      }
      blocks.push(block);
    }
    return { blocks };
  }

  static #parseBlock(raw: unknown): RichTextBlock | null {
    if (typeof raw !== "object" || raw === null) {
      return null;
    }
    const type: unknown = Reflect.get(raw, "type");
    const indent: unknown = Reflect.get(raw, "indent");
    const checked: unknown = Reflect.get(raw, "checked");
    const language: unknown = Reflect.get(raw, "language");
    const rawSpans: unknown = Reflect.get(raw, "spans");
    const blockType = RichTextClipboardSerializer.#BLOCK_TYPES.find(
      (candidate) => candidate === type,
    );
    if (blockType === undefined || !Array.isArray(rawSpans)) {
      return null;
    }
    const spans: RichTextSpan[] = [];
    for (const rawSpan of rawSpans) {
      if (typeof rawSpan !== "object" || rawSpan === null) {
        return null;
      }
      const text: unknown = Reflect.get(rawSpan, "text");
      const marks: unknown = Reflect.get(rawSpan, "marks");
      const link: unknown = Reflect.get(rawSpan, "link");
      if (typeof text !== "string" || !Array.isArray(marks)) {
        return null;
      }
      const validMarks = RichTextClipboardSerializer.#MARKS.filter((mark) => marks.includes(mark));
      const href = typeof link === "string" ? RichTextLinkSanitizer.sanitize(link) : undefined;
      spans.push(RichTextInlineEngine.createSpan(text, validMarks, href));
    }
    return RichTextBlockFactory.create(blockType, spans, {
      indent: typeof indent === "number" && Number.isFinite(indent) ? indent : 0,
      checked: checked === true,
      language: typeof language === "string" ? language.slice(0, 40) : "",
    });
  }
}
