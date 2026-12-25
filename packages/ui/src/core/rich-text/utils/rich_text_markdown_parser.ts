import { RichTextBlockFactory } from "./rich_text_block_factory.js";
import { RichTextInlineEngine } from "./rich_text_inline_engine.js";
import { RichTextMarkdownInlineParser } from "./rich_text_markdown_inline_parser.js";

import type { RichTextBlock } from "../types/rich_text_block.js";
import type { RichTextBlockType } from "../types/rich_text_block_type.js";
import type { RichTextDocument } from "../types/rich_text_document.js";
import type { RichTextMarkdownListLevel } from "../types/rich_text_markdown_list_level.js";
import type { RichTextMarkdownPendingList } from "../types/rich_text_markdown_pending_list.js";
import type { RichTextSpan } from "../types/rich_text_span.js";

/**
 * Parses CommonMark/GFM Markdown into a flat rich text document: ATX and setext headings, fenced
 * and indented code, block quotes, bullet/ordered/task lists with nesting, thematic breaks, hard
 * breaks, and `<br>` placeholder lines (used to preserve empty paragraphs).
 */
export class RichTextMarkdownParser {
  static readonly #FENCE = /^( {0,3})(`{3,}|~{3,})[ \t]*([^\s`]*)[^`]*$/u;
  static readonly #CLOSING_FENCE = /^ {0,3}(`{3,}|~{3,})[ \t]*$/u;
  static readonly #ATX = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?(?:[ \t]+#+)?[ \t]*$/u;
  static readonly #THEMATIC = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/u;
  static readonly #SETEXT_H1 = /^ {0,3}=+[ \t]*$/u;
  static readonly #SETEXT_H2 = /^ {0,3}-+[ \t]*$/u;
  static readonly #QUOTE = /^ {0,3}>[ \t]?(.*)$/u;
  static readonly #NESTED_QUOTE = /^ {0,3}>[ \t]?/u;
  static readonly #LIST_ITEM = /^([ \t]*)([-*+]|\d{1,9}[.)])(?:([ \t]+)(.*))?$/u;
  static readonly #TASK = /^\[([ xX])\](?:[ \t]+(.*))?$/u;
  static readonly #BREAK_LINE = /^\s*<br\s*\/?>\s*$/iu;
  static readonly #INDENTED_CODE = /^(?: {4}|\t)/u;
  static readonly #HARD_BREAK_END = /(?:[^\\]\\|\s{2})$/u;

  readonly #blocks: RichTextBlock[] = [];
  #paragraph: string[] | null = null;
  #list: RichTextMarkdownPendingList | null = null;
  #listStack: RichTextMarkdownListLevel[] = [];
  #previousBlank = false;

  static parse(markdown: string): RichTextDocument {
    return new RichTextMarkdownParser().#run(markdown);
  }

  #run(markdown: string): RichTextDocument {
    const lines = markdown.replaceAll(/\r\n?/gu, "\n").split("\n");
    let index = 0;
    while (index < lines.length) {
      index = this.#parseLine(lines, index);
    }
    this.#flushAll();
    return RichTextBlockFactory.normalizeDocument({ blocks: this.#blocks });
  }

  /** Consumes one or more lines starting at `index` and returns the next unread index. */
  #parseLine(lines: readonly string[], index: number): number {
    const line = RichTextMarkdownParser.#expandTabs(lines[index] ?? "");

    const fence = RichTextMarkdownParser.#FENCE.exec(line);
    if (fence !== null) {
      return this.#parseFence(lines, index, fence);
    }

    if (line.trim().length === 0) {
      this.#flushAll();
      this.#previousBlank = true;
      return index + 1;
    }

    if (RichTextMarkdownParser.#BREAK_LINE.test(line)) {
      this.#startBlock();
      this.#blocks.push(RichTextBlockFactory.paragraph());
      return index + 1;
    }

    // An open list item absorbs indented or lazy continuation lines.
    const pending = this.#list;
    if (pending !== null && !RichTextMarkdownParser.#startsBlock(line)) {
      const leading = line.length - line.trimStart().length;
      if (!this.#previousBlank || leading >= pending.contentColumn) {
        if (this.#previousBlank) {
          const lastIndex = pending.lines.length - 1;
          pending.lines[lastIndex] = `${pending.lines[lastIndex] ?? ""}\\`;
        }
        pending.lines.push(line.trim());
        this.#previousBlank = false;
        return index + 1;
      }
    }

    const paragraph = this.#paragraph;
    if (paragraph !== null) {
      if (RichTextMarkdownParser.#SETEXT_H1.test(line)) {
        this.#paragraph = null;
        this.#blocks.push(
          RichTextBlockFactory.create("heading1", RichTextMarkdownParser.#inline(paragraph)),
        );
        return index + 1;
      }
      if (RichTextMarkdownParser.#SETEXT_H2.test(line)) {
        this.#paragraph = null;
        this.#blocks.push(
          RichTextBlockFactory.create("heading2", RichTextMarkdownParser.#inline(paragraph)),
        );
        return index + 1;
      }
    }

    if (RichTextMarkdownParser.#THEMATIC.test(line)) {
      this.#startBlock();
      this.#blocks.push(RichTextBlockFactory.create("divider"));
      return index + 1;
    }

    const atx = RichTextMarkdownParser.#ATX.exec(line);
    if (atx !== null) {
      this.#startBlock();
      const type = RichTextMarkdownParser.#headingType((atx[1] ?? "#").length);
      this.#blocks.push(
        RichTextBlockFactory.create(type, RichTextMarkdownParser.#inline([atx[2] ?? ""])),
      );
      return index + 1;
    }

    const quote = RichTextMarkdownParser.#QUOTE.exec(line);
    if (quote !== null) {
      return this.#parseQuote(lines, index, quote);
    }

    const item = RichTextMarkdownParser.#LIST_ITEM.exec(line);
    if (
      item !== null &&
      (paragraph === null || RichTextMarkdownParser.#canInterruptParagraph(item))
    ) {
      this.#parseListItem(item);
      return index + 1;
    }

    if (paragraph === null && RichTextMarkdownParser.#INDENTED_CODE.test(line)) {
      return this.#parseIndentedCode(lines, index);
    }

    this.#flushList();
    this.#listStack = [];
    if (paragraph === null) {
      this.#paragraph = [line.trimStart()];
    } else {
      paragraph.push(line.trimStart());
    }
    this.#previousBlank = false;
    return index + 1;
  }

  #parseFence(lines: readonly string[], index: number, fence: RegExpExecArray): number {
    this.#startBlock();
    const indentWidth = (fence[1] ?? "").length;
    const marker = fence[2] ?? "```";
    const codeLines: string[] = [];
    let cursor = index + 1;
    while (cursor < lines.length) {
      const codeLine = lines[cursor] ?? "";
      const closing = RichTextMarkdownParser.#CLOSING_FENCE.exec(codeLine)?.[1];
      if (
        closing !== undefined &&
        closing.startsWith(marker.charAt(0)) &&
        closing.length >= marker.length
      ) {
        break;
      }
      codeLines.push(RichTextMarkdownParser.#stripIndent(codeLine, indentWidth));
      cursor += 1;
    }
    this.#blocks.push(RichTextMarkdownParser.#codeBlock(codeLines.join("\n"), fence[3] ?? ""));
    return cursor + 1;
  }

  #parseQuote(lines: readonly string[], index: number, quote: RegExpExecArray): number {
    this.#startBlock();
    const quoteLines = [RichTextMarkdownParser.#stripNestedQuotes(quote[1] ?? "")];
    let cursor = index + 1;
    // A trailing backslash or two spaces is a hard break that continues the same quote block.
    while (
      cursor < lines.length &&
      RichTextMarkdownParser.#HARD_BREAK_END.test(quoteLines.at(-1) ?? "")
    ) {
      const nextQuote = RichTextMarkdownParser.#QUOTE.exec(lines[cursor] ?? "");
      if (nextQuote === null) {
        break;
      }
      quoteLines.push(RichTextMarkdownParser.#stripNestedQuotes(nextQuote[1] ?? ""));
      cursor += 1;
    }
    this.#blocks.push(
      RichTextBlockFactory.create("quote", RichTextMarkdownParser.#inline(quoteLines)),
    );
    return cursor;
  }

  static #stripNestedQuotes(content: string): string {
    let result = content;
    while (RichTextMarkdownParser.#NESTED_QUOTE.test(result)) {
      result = result.replace(RichTextMarkdownParser.#NESTED_QUOTE, "");
    }
    return result;
  }

  #parseListItem(item: RegExpExecArray): void {
    this.#flushAll();
    const leading = (item[1] ?? "").length;
    const marker = item[2] ?? "-";
    const gap = Math.min(4, Math.max(1, (item[3] ?? " ").length));
    const contentColumn = leading + marker.length + gap;
    while (this.#listStack.length > 0) {
      const top = this.#listStack.at(-1);
      if (top === undefined || leading >= top.contentColumn) {
        break;
      }
      this.#listStack.pop();
      if (leading >= top.leading) {
        break;
      }
    }
    const indent = this.#listStack.length;
    this.#listStack.push({ leading, contentColumn });
    let content = item[4] ?? "";
    const ordered = /\d/u.test(marker.charAt(0));
    let type: RichTextBlockType = ordered ? "ordered" : "bullet";
    let checked = false;
    const task = ordered ? null : RichTextMarkdownParser.#TASK.exec(content);
    if (task !== null) {
      type = "task";
      checked = (task[1] ?? " ").toLowerCase() === "x";
      content = task[2] ?? "";
    }
    this.#list = { type, indent, checked, contentColumn, lines: [content] };
    this.#previousBlank = false;
  }

  #parseIndentedCode(lines: readonly string[], index: number): number {
    this.#startBlock();
    const codeLines: string[] = [];
    let cursor = index;
    while (cursor < lines.length) {
      const codeLine = RichTextMarkdownParser.#expandTabs(lines[cursor] ?? "");
      if (codeLine.trim().length > 0 && !RichTextMarkdownParser.#INDENTED_CODE.test(codeLine)) {
        break;
      }
      codeLines.push(codeLine.slice(4));
      cursor += 1;
    }
    while (codeLines.length > 0 && (codeLines.at(-1) ?? "").trim().length === 0) {
      codeLines.pop();
    }
    this.#blocks.push(RichTextMarkdownParser.#codeBlock(codeLines.join("\n"), ""));
    return cursor;
  }

  #startBlock(): void {
    this.#flushAll();
    this.#listStack = [];
    this.#previousBlank = false;
  }

  #flushAll(): void {
    const paragraph = this.#paragraph;
    if (paragraph !== null) {
      this.#blocks.push(
        RichTextBlockFactory.create("paragraph", RichTextMarkdownParser.#inline(paragraph)),
      );
      this.#paragraph = null;
    }
    this.#flushList();
  }

  #flushList(): void {
    const list = this.#list;
    if (list !== null) {
      this.#blocks.push(
        RichTextBlockFactory.create(list.type, RichTextMarkdownParser.#inline(list.lines), {
          indent: list.indent,
          checked: list.checked,
        }),
      );
      this.#list = null;
    }
  }

  static #headingType(level: number): RichTextBlockType {
    if (level <= 1) {
      return "heading1";
    }
    return level === 2 ? "heading2" : "heading3";
  }

  static #codeBlock(text: string, language: string): RichTextBlock {
    return RichTextBlockFactory.create(
      "code",
      text.length > 0 ? [RichTextInlineEngine.createSpan(text, [])] : [],
      { language },
    );
  }

  static #expandTabs(line: string): string {
    if (!line.includes("\t")) {
      return line;
    }
    let result = "";
    for (const char of line) {
      result += char === "\t" ? " ".repeat(4 - (result.length % 4)) : char;
    }
    return result;
  }

  static #stripIndent(line: string, width: number): string {
    let removed = 0;
    while (removed < width && line.charAt(removed) === " ") {
      removed += 1;
    }
    return line.slice(removed);
  }

  static #startsBlock(line: string): boolean {
    return (
      RichTextMarkdownParser.#FENCE.test(line) ||
      RichTextMarkdownParser.#ATX.test(line) ||
      RichTextMarkdownParser.#THEMATIC.test(line) ||
      RichTextMarkdownParser.#QUOTE.test(line) ||
      RichTextMarkdownParser.#LIST_ITEM.test(line) ||
      RichTextMarkdownParser.#BREAK_LINE.test(line)
    );
  }

  /** CommonMark: only bullets and `1.` lists with content may interrupt a paragraph. */
  static #canInterruptParagraph(item: RegExpExecArray): boolean {
    const marker = item[2] ?? "";
    const content = (item[4] ?? "").trim();
    if (content.length === 0) {
      return false;
    }
    return !/\d/u.test(marker.charAt(0)) || /^1[.)]$/u.test(marker);
  }

  /**
   * Joins source lines into one inline string: a trailing backslash or two-plus spaces becomes a
   * hard break (`\n`), and any other line ending is a soft break that renders as a space.
   */
  static #inline(lines: readonly string[]): readonly RichTextSpan[] {
    let joined = "";
    for (const [index, line] of lines.entries()) {
      if (index === lines.length - 1) {
        joined += line.trimEnd().replace(/(^|[^\\])\\$/u, "$1");
      } else if (/(?:^|[^\\])\\$/u.test(line)) {
        joined += `${line.slice(0, -1)}\n`;
      } else if (/ {2,}$/u.test(line)) {
        joined += `${line.trimEnd()}\n`;
      } else {
        joined += `${line.trimEnd()} `;
      }
    }
    return RichTextMarkdownInlineParser.parse(joined);
  }
}
