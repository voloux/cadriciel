import { RichTextBlockFactory } from "./rich_text_block_factory.js";
import { RichTextInlineEngine } from "./rich_text_inline_engine.js";
import { RichTextLinkSanitizer } from "./rich_text_link_sanitizer.js";
import { RichTextMarkdownParser } from "./rich_text_markdown_parser.js";

import type { RichTextBlock } from "../types/rich_text_block.js";
import type { RichTextBlockType } from "../types/rich_text_block_type.js";
import type { RichTextClipboardNode } from "../types/rich_text_clipboard_node.js";
import type { RichTextClipboardPendingBlock } from "../types/rich_text_clipboard_pending_block.js";
import type { RichTextClipboardWalkContext } from "../types/rich_text_clipboard_walk_context.js";
import type { RichTextDocument } from "../types/rich_text_document.js";
import type { RichTextMark } from "../types/rich_text_mark.js";

/**
 * Converts pasted HTML (from browsers, Google Docs, Microsoft Word, Notion, and other editors) or
 * plain text into a rich text fragment. Only the supported vocabulary survives: scripts, styles,
 * event handlers, and unsafe link schemes are dropped by construction because nothing outside the
 * known tags and inline styles is ever copied.
 */
export class RichTextClipboardParser {
  static readonly #ELEMENT_NODE = 1;
  static readonly #TEXT_NODE = 3;
  static readonly #IGNORED = new Set([
    "SCRIPT",
    "STYLE",
    "HEAD",
    "META",
    "LINK",
    "TITLE",
    "TEMPLATE",
    "NOSCRIPT",
    "IFRAME",
    "OBJECT",
    "EMBED",
    "SVG",
    "CANVAS",
    "VIDEO",
    "AUDIO",
    "SELECT",
    "TEXTAREA",
    "BUTTON",
  ]);
  static readonly #BLOCKS = new Set([
    "P",
    "DIV",
    "SECTION",
    "ARTICLE",
    "HEADER",
    "FOOTER",
    "MAIN",
    "NAV",
    "ASIDE",
    "FIGURE",
    "FIGCAPTION",
    "ADDRESS",
    "DT",
    "DD",
    "DL",
    "TR",
    "CAPTION",
    "DETAILS",
    "SUMMARY",
    "CENTER",
  ]);
  static readonly #MARK_TAGS: ReadonlyMap<string, RichTextMark> = new Map([
    ["B", "bold"],
    ["STRONG", "bold"],
    ["I", "italic"],
    ["EM", "italic"],
    ["CITE", "italic"],
    ["DFN", "italic"],
    ["VAR", "italic"],
    ["U", "underline"],
    ["INS", "underline"],
    ["S", "strike"],
    ["STRIKE", "strike"],
    ["DEL", "strike"],
    ["CODE", "code"],
    ["KBD", "code"],
    ["SAMP", "code"],
    ["TT", "code"],
  ]);
  static readonly #MONOSPACE =
    /\b(?:monospace|courier|consolas|monaco|menlo|"?source code|fira code|jetbrains mono|sf mono)\b/iu;
  static readonly #MARKDOWN_HINT =
    /(?:^|\n)(?: {0,3}(?:#{1,6}\s|[-*+]\s|\d+[.)]\s|>\s?|```|~~~|-{3,}\s*$))|\*\*[^*\n]+\*\*|__[^_\n]+__|~~[^~\n]+~~|`[^`\n]+`|\[[^\]\n]+\]\([^)\s]+\)/u;

  readonly #blocks: RichTextBlock[] = [];
  #current: RichTextClipboardPendingBlock | null = null;

  static fromHtml(root: RichTextClipboardNode): RichTextDocument {
    return new RichTextClipboardParser().#parseHtml(root);
  }

  #parseHtml(root: RichTextClipboardNode): RichTextDocument {
    this.#walkChildren(root, {
      marks: new Set(),
      link: undefined,
      listTypes: [],
      quote: false,
      pre: false,
    });
    this.#finishBlock();
    return RichTextClipboardParser.#finalize(this.#blocks);
  }

  /** Parses plain text, treating it as Markdown when it contains recognizable syntax. */
  static fromPlainText(text: string, allowMarkdown = true): RichTextDocument {
    const normalized = text.replaceAll(/\r\n?/gu, "\n").replace(/\n$/u, "");
    if (allowMarkdown && RichTextClipboardParser.#MARKDOWN_HINT.test(normalized)) {
      return RichTextMarkdownParser.parse(normalized);
    }
    const blocks = normalized
      .split("\n")
      .map((line) =>
        RichTextBlockFactory.paragraph(
          line.length > 0 ? [RichTextInlineEngine.createSpan(line, [])] : [],
        ),
      );
    return RichTextClipboardParser.#finalize(blocks);
  }

  static #finalize(blocks: readonly RichTextBlock[]): RichTextDocument {
    if (blocks.length === 0) {
      return RichTextBlockFactory.emptyDocument();
    }
    // A fragment must not end in a divider-normalizing paragraph that the user never copied.
    return { blocks: blocks.map((block) => RichTextBlockFactory.normalizeBlock(block)) };
  }

  #walkChildren(node: RichTextClipboardNode, context: RichTextClipboardWalkContext): void {
    for (const child of node.childNodes) {
      this.#walk(child, context);
    }
  }

  #walk(node: RichTextClipboardNode, context: RichTextClipboardWalkContext): void {
    if (node.nodeType === RichTextClipboardParser.#TEXT_NODE) {
      this.#appendText(node.nodeValue ?? "", context);
      return;
    }
    if (node.nodeType !== RichTextClipboardParser.#ELEMENT_NODE) {
      if (node.nodeType === 9 || node.nodeType === 11) {
        this.#walkChildren(node, context);
      }
      return;
    }
    const tag = node.nodeName.toUpperCase();
    if (RichTextClipboardParser.#IGNORED.has(tag)) {
      return;
    }
    const style = RichTextClipboardParser.#attribute(node, "style") ?? "";
    if (/display\s*:\s*none/iu.test(style)) {
      return;
    }

    switch (tag) {
      case "BR": {
        const block = this.#ensureBlock(context);
        block.spans.push(RichTextInlineEngine.createSpan("\n", [...context.marks], context.link));
        block.sawBreak = true;
        return;
      }
      case "HR": {
        this.#finishBlock();
        this.#blocks.push(RichTextBlockFactory.create("divider"));
        return;
      }
      case "IMG": {
        const alt = RichTextClipboardParser.#attribute(node, "alt")?.trim() ?? "";
        if (alt.length > 0) {
          this.#appendText(alt, context);
        }
        return;
      }
      case "INPUT": {
        const type = RichTextClipboardParser.#attribute(node, "type")?.toLowerCase();
        const current = this.#current;
        if (type === "checkbox" && current !== null && RichTextBlockFactory.isList(current.type)) {
          current.type = "task";
          current.checked = RichTextClipboardParser.#attribute(node, "checked") !== null;
        }
        return;
      }
      case "UL":
      case "OL": {
        this.#finishBlock();
        this.#walkChildren(node, {
          ...context,
          listTypes: [...context.listTypes, tag === "OL" ? "ordered" : "bullet"],
        });
        this.#finishBlock();
        return;
      }
      case "LI": {
        this.#finishBlock();
        const listType = context.listTypes.at(-1) ?? "bullet";
        const isTask = /\btask-list-item\b/u.test(
          RichTextClipboardParser.#attribute(node, "class") ?? "",
        );
        this.#current = RichTextClipboardParser.#pending(
          isTask ? "task" : listType,
          Math.max(0, context.listTypes.length - 1),
        );
        if (isTask) {
          this.#current.checked =
            RichTextClipboardParser.#attribute(node, "data-checked") === "true";
        }
        this.#walkChildren(node, RichTextClipboardParser.#inlineContext(node, tag, context));
        this.#finishBlock();
        return;
      }
      case "BLOCKQUOTE": {
        this.#finishBlock();
        this.#walkChildren(node, { ...context, quote: true });
        this.#finishBlock();
        return;
      }
      case "PRE": {
        this.#finishBlock();
        const block = RichTextClipboardParser.#pending("code", 0);
        block.language = RichTextClipboardParser.#codeLanguage(node);
        this.#current = block;
        this.#walkChildren(node, { ...context, pre: true, marks: new Set() });
        this.#finishBlock();
        return;
      }
      case "H1":
      case "H2":
      case "H3":
      case "H4":
      case "H5":
      case "H6": {
        this.#finishBlock();
        let type: RichTextBlockType = "heading3";
        if (tag === "H1") {
          type = "heading1";
        } else if (tag === "H2") {
          type = "heading2";
        }
        this.#current = RichTextClipboardParser.#pending(type, 0);
        this.#walkChildren(node, RichTextClipboardParser.#inlineContext(node, tag, context));
        this.#finishBlock();
        return;
      }
      case "TD":
      case "TH": {
        const block = this.#ensureBlock(context);
        if (block.spans.length > 0) {
          block.spans.push(RichTextInlineEngine.createSpan(" | ", []));
        }
        this.#walkChildren(node, RichTextClipboardParser.#inlineContext(node, tag, context));
        return;
      }
      default: {
        break;
      }
    }

    if (RichTextClipboardParser.#BLOCKS.has(tag) && !context.pre) {
      // Inside a list item, nested paragraphs continue the same item with a line break.
      const current = this.#current;
      if (
        current !== null &&
        RichTextBlockFactory.isList(current.type) &&
        current.spans.length > 0
      ) {
        current.spans.push(RichTextInlineEngine.createSpan("\n", []));
        this.#walkChildren(node, RichTextClipboardParser.#inlineContext(node, tag, context));
        return;
      }
      if (current === null || !RichTextBlockFactory.isList(current.type)) {
        this.#finishBlock();
      }
      this.#walkChildren(node, RichTextClipboardParser.#inlineContext(node, tag, context));
      if (current === null || !RichTextBlockFactory.isList(current.type)) {
        this.#finishBlock();
      }
      return;
    }

    this.#walkChildren(node, RichTextClipboardParser.#inlineContext(node, tag, context));
  }

  /** Derives the marks and link active inside an element from its tag and inline style. */
  static #inlineContext(
    node: RichTextClipboardNode,
    tag: string,
    context: RichTextClipboardWalkContext,
  ): RichTextClipboardWalkContext {
    const marks = new Set(context.marks);
    let link = context.link;
    const tagMark = RichTextClipboardParser.#MARK_TAGS.get(tag);
    if (tagMark !== undefined && !(tagMark === "code" && context.pre)) {
      marks.add(tagMark);
    }
    if (tag === "A") {
      const href = RichTextClipboardParser.#attribute(node, "href");
      link = RichTextLinkSanitizer.sanitize(href) ?? link;
    }
    const style = (RichTextClipboardParser.#attribute(node, "style") ?? "").toLowerCase();
    if (style.length > 0) {
      const weight = /font-weight\s*:\s*([a-z\d]+)/u.exec(style)?.[1];
      if (weight !== undefined) {
        if (
          weight === "bold" ||
          weight === "bolder" ||
          (/^\d+$/u.test(weight) && Number(weight) >= 600)
        ) {
          marks.add("bold");
        } else if (weight === "normal" || weight === "lighter" || /^\d+$/u.test(weight)) {
          marks.delete("bold");
        }
      }
      const fontStyle = /font-style\s*:\s*([a-z]+)/u.exec(style)?.[1];
      if (fontStyle === "italic" || fontStyle === "oblique") {
        marks.add("italic");
      } else if (fontStyle === "normal") {
        marks.delete("italic");
      }
      const decoration = /text-decoration(?:-line)?\s*:\s*([^;]+)/u.exec(style)?.[1] ?? "";
      if (decoration.includes("underline")) {
        marks.add("underline");
      }
      if (decoration.includes("line-through")) {
        marks.add("strike");
      }
      if (decoration.includes("none")) {
        marks.delete("underline");
        marks.delete("strike");
      }
      const family = /font-family\s*:\s*([^;]+)/u.exec(style)?.[1] ?? "";
      if (!context.pre && RichTextClipboardParser.#MONOSPACE.test(family)) {
        marks.add("code");
      }
    }
    return { ...context, marks, link };
  }

  #appendText(raw: string, context: RichTextClipboardWalkContext): void {
    if (context.pre) {
      const block = this.#ensureBlock(context);
      block.spans.push(RichTextInlineEngine.createSpan(raw.replaceAll(/\r\n?/gu, "\n"), []));
      return;
    }
    let text = raw.replaceAll(/[\t\n\r\f ]+/gu, " ");
    if (text.length === 0) {
      return;
    }
    const current = this.#current;
    const lastText = current?.spans.at(-1)?.text ?? "";
    if (current === null || current.spans.length === 0 || /[\s]$/u.test(lastText)) {
      text = text.replace(/^ /u, "");
      if (text.length === 0) {
        return;
      }
    }
    const block = this.#ensureBlock(context);
    block.spans.push(RichTextInlineEngine.createSpan(text, [...context.marks], context.link));
  }

  static #pending(type: RichTextBlockType, indent: number): RichTextClipboardPendingBlock {
    return { type, indent, checked: false, language: "", spans: [], sawBreak: false };
  }

  #ensureBlock(context: RichTextClipboardWalkContext): RichTextClipboardPendingBlock {
    this.#current ??= RichTextClipboardParser.#pending(context.quote ? "quote" : "paragraph", 0);
    return this.#current;
  }

  #finishBlock(): void {
    const current = this.#current;
    this.#current = null;
    if (current === null) {
      return;
    }
    let spans = RichTextInlineEngine.normalize(current.spans);
    if (current.type !== "code") {
      // Trim trailing collapsed whitespace and a single trailing line break left by `<br>`.
      const length = RichTextInlineEngine.lengthOf(spans);
      const text = RichTextInlineEngine.textOf(spans);
      const trimmedLength = text.replace(/[ \n]+$/u, "").length;
      if (trimmedLength < length) {
        spans = RichTextInlineEngine.slice(spans, 0, trimmedLength);
      }
    } else {
      const text = RichTextInlineEngine.textOf(spans).replace(/\n$/u, "");
      spans = text.length > 0 ? [RichTextInlineEngine.createSpan(text, [])] : [];
    }
    const isEmpty = spans.length === 0;
    if (isEmpty && current.type === "paragraph" && !current.sawBreak) {
      return;
    }
    this.#blocks.push(
      RichTextBlockFactory.create(current.type, spans, {
        indent: current.indent,
        checked: current.checked,
        language: current.language,
      }),
    );
  }

  static #codeLanguage(node: RichTextClipboardNode): string {
    const classes = [RichTextClipboardParser.#attribute(node, "class") ?? ""];
    for (const child of node.childNodes) {
      if (child.nodeName.toUpperCase() === "CODE") {
        classes.push(RichTextClipboardParser.#attribute(child, "class") ?? "");
      }
    }
    for (const value of classes) {
      const match = /(?:^|\s)(?:language|lang)-([\w+#.-]+)/u.exec(value);
      if (match !== null) {
        return match[1] ?? "";
      }
    }
    return RichTextClipboardParser.#attribute(node, "data-language") ?? "";
  }

  static #attribute(node: RichTextClipboardNode, name: string): string | null {
    return node.getAttribute === undefined ? null : node.getAttribute(name);
  }
}
