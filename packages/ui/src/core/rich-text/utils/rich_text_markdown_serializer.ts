import { RichTextBlockFactory } from "./rich_text_block_factory.js";
import { RichTextLinkSanitizer } from "./rich_text_link_sanitizer.js";
import { RichTextListNumbering } from "./rich_text_list_numbering.js";

import type { RichTextBlock } from "../types/rich_text_block.js";
import type { RichTextDocument } from "../types/rich_text_document.js";
import type { RichTextMark } from "../types/rich_text_mark.js";
import type { RichTextSpan } from "../types/rich_text_span.js";

/**
 * Serializes documents to CommonMark + GFM Markdown that round-trips through
 * `RichTextMarkdownParser`. Underline (which Markdown lacks) is written as `<u>` and empty
 * paragraphs as `<br>` lines, both of which standard renderers display correctly.
 */
export class RichTextMarkdownSerializer {
  static readonly #OPEN: Readonly<Record<Exclude<RichTextMark, "code">, string>> = {
    bold: "**",
    italic: "*",
    underline: "<u>",
    strike: "~~",
  };
  static readonly #CLOSE: Readonly<Record<Exclude<RichTextMark, "code">, string>> = {
    bold: "**",
    italic: "*",
    underline: "</u>",
    strike: "~~",
  };
  static readonly #WRAP_ORDER: ReadonlyArray<Exclude<RichTextMark, "code">> = [
    "bold",
    "italic",
    "strike",
    "underline",
  ];

  static serialize(document: RichTextDocument): string {
    if (RichTextBlockFactory.isEmptyDocument(document)) {
      return "";
    }
    const numbers = RichTextListNumbering.compute(document);
    let output = "";
    let previous: RichTextBlock | undefined;
    for (const [index, block] of document.blocks.entries()) {
      const isLastEmpty =
        index === document.blocks.length - 1 &&
        block.type === "paragraph" &&
        block.spans.length === 0;
      if (isLastEmpty && index > 0) {
        // The trailing caret paragraph the editor keeps after dividers or on Enter is not content.
        break;
      }
      if (previous !== undefined) {
        output += RichTextMarkdownSerializer.#separator(previous, block);
      }
      output += RichTextMarkdownSerializer.#serializeBlock(block, numbers[index] ?? 1);
      previous = block;
    }
    return output;
  }

  static #separator(previous: RichTextBlock, next: RichTextBlock): string {
    const bothLists =
      RichTextBlockFactory.isList(previous.type) && RichTextBlockFactory.isList(next.type);
    return bothLists ? "\n" : "\n\n";
  }

  static #serializeBlock(block: RichTextBlock, number: number): string {
    switch (block.type) {
      case "divider": {
        return "---";
      }
      case "code": {
        return RichTextMarkdownSerializer.#serializeCode(block);
      }
      case "paragraph": {
        if (block.spans.length === 0) {
          return "<br>";
        }
        return RichTextMarkdownSerializer.#withContinuation(
          RichTextMarkdownSerializer.serializeInline(block.spans),
          "",
          "",
        );
      }
      case "heading1":
      case "heading2":
      case "heading3": {
        const level = Number(block.type.slice(-1));
        const content = RichTextMarkdownSerializer.serializeInline(block.spans).replaceAll(
          "\\\n",
          "<br>",
        );
        const prefix = "#".repeat(level);
        return content.length === 0 ? prefix : `${prefix} ${content}`;
      }
      case "quote": {
        const content = RichTextMarkdownSerializer.serializeInline(block.spans);
        return content.length === 0
          ? ">"
          : RichTextMarkdownSerializer.#withContinuation(content, "> ", "> ");
      }
      case "bullet":
      case "ordered":
      case "task": {
        const indent = "    ".repeat(block.indent);
        let marker = "- ";
        if (block.type === "ordered") {
          marker = `${String(number)}. `;
        } else if (block.type === "task") {
          marker = block.checked ? "- [x] " : "- [ ] ";
        }
        const content = RichTextMarkdownSerializer.serializeInline(block.spans);
        if (content.length === 0) {
          return `${indent}${marker}`.trimEnd();
        }
        const continuation = " ".repeat(
          indent.length + (block.type === "task" ? 2 : marker.length),
        );
        return RichTextMarkdownSerializer.#withContinuation(
          content,
          `${indent}${marker}`,
          continuation,
        );
      }
    }
  }

  /** Applies block prefixes to each hard-broken line and escapes block syntax at line starts. */
  static #withContinuation(
    content: string,
    firstPrefix: string,
    continuationPrefix: string,
  ): string {
    const lines = content.split("\\\n");
    return lines
      .map((line, index) => {
        const escaped = RichTextMarkdownSerializer.#escapeLineStart(line);
        return `${index === 0 ? firstPrefix : continuationPrefix}${escaped}`;
      })
      .join("\\\n");
  }

  static #escapeLineStart(line: string): string {
    let result = line;
    const leadingSpaces = /^ +/u.exec(result)?.[0].length ?? 0;
    if (leadingSpaces > 0) {
      result = `${"&#32;".repeat(leadingSpaces)}${result.slice(leadingSpaces)}`;
    }
    if (/^#{1,6}(?:\s|$)/u.test(result)) {
      return `\\${result}`;
    }
    if (/^[>+-](?:\s|$)/u.test(result) || /^(?:=+|-+)\s*$/u.test(result)) {
      return `\\${result}`;
    }
    if (/^(?:`{3}|~{3})/u.test(result)) {
      return `\\${result}`;
    }
    const ordered = /^(\d+)([.)])(\s|$)/u.exec(result);
    if (ordered !== null) {
      const digits = ordered[1] ?? "";
      return `${digits}\\${result.slice(digits.length)}`;
    }
    return result;
  }

  static #serializeCode(block: RichTextBlock): string {
    const text = RichTextBlockFactory.textOf(block);
    let longest = 0;
    for (const match of text.matchAll(/`+/gu)) {
      longest = Math.max(longest, match[0].length);
    }
    const fence = "`".repeat(Math.max(3, longest + 1));
    return `${fence}${block.language}\n${text}${text.length > 0 ? "\n" : ""}${fence}`;
  }

  /** Serializes inline spans with balanced, CommonMark-valid delimiters. */
  static serializeInline(spans: readonly RichTextSpan[]): string {
    let output = "";
    let groupStart = 0;
    while (groupStart < spans.length) {
      const link = spans[groupStart]?.link;
      let groupEnd = groupStart + 1;
      while (groupEnd < spans.length && spans[groupEnd]?.link === link) {
        groupEnd += 1;
      }
      const group = spans.slice(groupStart, groupEnd);
      output +=
        link === undefined
          ? RichTextMarkdownSerializer.#serializeMarks(group)
          : RichTextMarkdownSerializer.#serializeLink(group, link);
      groupStart = groupEnd;
    }
    return output;
  }

  static #serializeLink(spans: readonly RichTextSpan[], href: string): string {
    const safeHref = RichTextLinkSanitizer.sanitize(href);
    const inner = RichTextMarkdownSerializer.#serializeMarks(spans);
    if (safeHref === undefined) {
      return inner;
    }
    const plainText = spans.map((span) => span.text).join("");
    const unformatted = spans.every((span) => span.marks.length === 0);
    if (unformatted && plainText === safeHref && /^(?:https?|mailto):[^\s<>]+$/iu.test(safeHref)) {
      return `<${safeHref}>`;
    }
    const destination = /[\s()<>]/u.test(safeHref)
      ? `<${safeHref.replaceAll(">", "%3E").replaceAll("<", "%3C")}>`
      : safeHref;
    return `[${inner}](${destination})`;
  }

  static #serializeMarks(spans: readonly RichTextSpan[]): string {
    let output = "";
    const stack: Array<Exclude<RichTextMark, "code">> = [];
    let pendingWhitespace = "";
    for (const span of spans) {
      const isWhitespaceCode =
        span.marks.includes("code") && span.text.trim().length === 0 && !span.text.includes("\n");
      const leading = isWhitespaceCode ? "" : (/^\s*/u.exec(span.text)?.[0] ?? "");
      const trailing =
        isWhitespaceCode || span.text.length <= leading.length
          ? ""
          : (/\s*$/u.exec(span.text)?.[0] ?? "");
      const core = span.text.slice(leading.length, span.text.length - trailing.length);
      pendingWhitespace += leading;
      if (core.length === 0) {
        continue;
      }
      const desired = RichTextMarkdownSerializer.#WRAP_ORDER.filter((mark) =>
        span.marks.includes(mark),
      );
      // Close from the top of the stack down to the first mark that is no longer wanted.
      const firstUnwanted = stack.findIndex((mark) => !desired.includes(mark));
      if (firstUnwanted !== -1) {
        while (stack.length > firstUnwanted) {
          const mark = stack.pop();
          if (mark !== undefined) {
            output += RichTextMarkdownSerializer.#CLOSE[mark];
          }
        }
      }
      output += RichTextMarkdownSerializer.#hardBreaks(pendingWhitespace);
      pendingWhitespace = "";
      for (const mark of desired) {
        if (!stack.includes(mark)) {
          stack.push(mark);
          output += RichTextMarkdownSerializer.#OPEN[mark];
        }
      }
      output += span.marks.includes("code")
        ? RichTextMarkdownSerializer.#codeSpan(core)
        : RichTextMarkdownSerializer.escapeText(core);
      pendingWhitespace += trailing;
    }
    while (stack.length > 0) {
      const mark = stack.pop();
      if (mark !== undefined) {
        output += RichTextMarkdownSerializer.#CLOSE[mark];
      }
    }
    return output + RichTextMarkdownSerializer.#hardBreaks(pendingWhitespace);
  }

  static #hardBreaks(whitespace: string): string {
    return whitespace.replaceAll("\n", "\\\n");
  }

  static #codeSpan(text: string): string {
    const lines = text.split("\n");
    return lines
      .map((line) => {
        if (line.length === 0) {
          return "";
        }
        let longest = 0;
        for (const match of line.matchAll(/`+/gu)) {
          longest = Math.max(longest, match[0].length);
        }
        const fence = "`".repeat(longest + 1);
        const padded =
          line.startsWith("`") || line.endsWith("`") || /^ .* $/u.test(line) ? ` ${line} ` : line;
        return `${fence}${padded}${fence}`;
      })
      .join("\\\n");
  }

  /** Escapes characters that would otherwise be read as inline Markdown syntax. */
  static escapeText(text: string): string {
    let output = "";
    const chars: string[] = [];
    for (const char of text) {
      chars.push(char);
    }
    for (const [index, char] of chars.entries()) {
      switch (char) {
        case "\\":
        case "*":
        case "`":
        case "[":
        case "]":
        case "~":
        case "<": {
          output += `\\${char}`;
          break;
        }
        case "_": {
          const before = chars[index - 1];
          const after = chars[index + 1];
          const intraword =
            before !== undefined &&
            after !== undefined &&
            /[\p{L}\p{N}]/u.test(before) &&
            /[\p{L}\p{N}]/u.test(after);
          output += intraword ? "_" : "\\_";
          break;
        }
        case "&": {
          output += /^&(?:#\d+|#[xX][\da-fA-F]+|[a-zA-Z][a-zA-Z\d]*);/u.test(
            chars.slice(index, index + 40).join(""),
          )
            ? "\\&"
            : "&";
          break;
        }
        case "\n": {
          output += "\\\n";
          break;
        }
        default: {
          output += char;
        }
      }
    }
    return output;
  }
}
