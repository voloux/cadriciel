import { RichTextMarkdownInlineParser } from "./rich_text_markdown_inline_parser.js";

import type { RichTextBlockType } from "../types/rich_text_block_type.js";
import type { RichTextSourceSegment } from "../types/rich_text_source_segment.js";

/**
 * Splits Markdown source into styled segments so a plain multiline text input can render formatting
 * live while the user types (React Native source mode). Syntax characters are flagged so views can
 * dim them, and content carries its block type and inline marks.
 */
export class RichTextSourceHighlighter {
  static readonly #FENCE = /^ {0,3}(`{3,}|~{3,})/u;
  static readonly #ATX = /^( {0,3}#{1,6})([ \t]+|$)/u;
  static readonly #THEMATIC = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/u;
  static readonly #QUOTE = /^( {0,3}>[ \t]?)/u;
  static readonly #TASK = /^([ \t]*[-*+][ \t]+\[[ xX]\])([ \t]+|$)/u;
  static readonly #LIST = /^([ \t]*(?:[-*+]|\d{1,9}[.)]))([ \t]+|$)/u;

  static highlight(source: string): readonly RichTextSourceSegment[] {
    const segments: RichTextSourceSegment[] = [];
    let offset = 0;
    let fence: string | null = null;
    const lines = source.split("\n");
    for (const [index, line] of lines.entries()) {
      const fenceMatch = RichTextSourceHighlighter.#FENCE.exec(line)?.[1];
      if (fence !== null) {
        const closes =
          fenceMatch !== undefined &&
          fenceMatch.startsWith(fence.charAt(0)) &&
          fenceMatch.length >= fence.length;
        RichTextSourceHighlighter.#push(segments, line, offset, "code", closes);
        if (closes) {
          fence = null;
        }
      } else if (fenceMatch !== undefined) {
        fence = fenceMatch;
        RichTextSourceHighlighter.#push(segments, line, offset, "code", true);
      } else {
        RichTextSourceHighlighter.#highlightLine(segments, line, offset);
      }
      offset += line.length;
      if (index < lines.length - 1) {
        RichTextSourceHighlighter.#push(
          segments,
          "\n",
          offset,
          fence === null ? "paragraph" : "code",
          false,
        );
        offset += 1;
      }
    }
    return segments;
  }

  static #push(
    segments: RichTextSourceSegment[],
    text: string,
    start: number,
    blockType: RichTextBlockType,
    syntax: boolean,
  ): void {
    if (text.length === 0) {
      return;
    }
    segments.push({ start, end: start + text.length, text, blockType, marks: [], syntax });
  }

  static #highlightLine(segments: RichTextSourceSegment[], line: string, offset: number): void {
    if (RichTextSourceHighlighter.#THEMATIC.test(line)) {
      RichTextSourceHighlighter.#push(segments, line, offset, "divider", true);
      return;
    }
    let blockType: RichTextBlockType = "paragraph";
    let prefixLength = 0;
    const atx = RichTextSourceHighlighter.#ATX.exec(line);
    const quote = RichTextSourceHighlighter.#QUOTE.exec(line);
    const task = RichTextSourceHighlighter.#TASK.exec(line);
    const list = RichTextSourceHighlighter.#LIST.exec(line);
    if (atx !== null) {
      const level = (atx[1] ?? "").trim().length;
      if (level === 1) {
        blockType = "heading1";
      } else {
        blockType = level === 2 ? "heading2" : "heading3";
      }
      prefixLength = atx[0].length;
    } else if (quote !== null) {
      blockType = "quote";
      prefixLength = quote[0].length;
    } else if (task !== null) {
      blockType = "task";
      prefixLength = task[0].length;
    } else if (list !== null) {
      blockType = /\d/u.test((list[1] ?? "").trim().charAt(0)) ? "ordered" : "bullet";
      prefixLength = list[0].length;
    }
    RichTextSourceHighlighter.#push(segments, line.slice(0, prefixLength), offset, blockType, true);
    const content = line.slice(prefixLength);
    const lineEnd = offset + line.length;
    // Segments must tile the source exactly (the native input renders them as its value), so
    // any gap between tokens is filled with plain text and overlaps are clipped.
    let cursor = offset + prefixLength;
    for (const token of RichTextMarkdownInlineParser.tokenize(content, cursor)) {
      const start = Math.max(cursor, token.sourceStart);
      const end = Math.min(lineEnd, token.sourceEnd);
      if (start > cursor) {
        RichTextSourceHighlighter.#push(
          segments,
          line.slice(cursor - offset, start - offset),
          cursor,
          blockType,
          false,
        );
      }
      if (end <= start) {
        continue;
      }
      const text = line.slice(start - offset, end - offset);
      const syntax = token.kind === "syntax";
      segments.push(
        token.link === undefined
          ? { start, end, text, blockType, marks: token.marks, syntax }
          : { start, end, text, blockType, marks: token.marks, syntax, link: token.link },
      );
      cursor = end;
    }
    if (cursor < lineEnd) {
      RichTextSourceHighlighter.#push(
        segments,
        line.slice(cursor - offset),
        cursor,
        blockType,
        false,
      );
    }
  }

  /** The segment the caret sits in (preferring the one ending at the caret), for toolbar state. */
  static segmentAt(
    segments: readonly RichTextSourceSegment[],
    offset: number,
  ): RichTextSourceSegment | undefined {
    return (
      segments.find(
        (segment) =>
          !segment.syntax &&
          offset > segment.start &&
          offset <= segment.end &&
          segment.text !== "\n",
      ) ??
      segments.find(
        (segment) => offset >= segment.start && offset <= segment.end && segment.text !== "\n",
      )
    );
  }
}
