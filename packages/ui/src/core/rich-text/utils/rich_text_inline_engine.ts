import type { RichTextLinkRange } from "../types/rich_text_link_range.js";
import type { RichTextMark } from "../types/rich_text_mark.js";
import type { RichTextSpan } from "../types/rich_text_span.js";
import type { RichTextSpanFormat } from "../types/rich_text_span_format.js";

/**
 * Pure, immutable operations over a block's inline spans. Every function returns normalized spans:
 * no empty runs, adjacent runs with identical formatting merged, and marks stored in a canonical
 * order so formats can be compared cheaply.
 */
export class RichTextInlineEngine {
  static readonly MARK_ORDER: readonly RichTextMark[] = [
    "bold",
    "italic",
    "underline",
    "strike",
    "code",
  ];

  static normalizeMarks(marks: readonly RichTextMark[]): readonly RichTextMark[] {
    if (marks.length === 0) {
      return marks;
    }
    return RichTextInlineEngine.MARK_ORDER.filter((mark) => marks.includes(mark));
  }

  static sameMarks(left: readonly RichTextMark[], right: readonly RichTextMark[]): boolean {
    if (left.length !== right.length) {
      return false;
    }
    return left.every((mark, index) => right[index] === mark);
  }

  static sameFormat(left: RichTextSpanFormat, right: RichTextSpanFormat): boolean {
    return left.link === right.link && RichTextInlineEngine.sameMarks(left.marks, right.marks);
  }

  static createSpan(text: string, marks: readonly RichTextMark[], link?: string): RichTextSpan {
    const normalizedMarks = RichTextInlineEngine.normalizeMarks(marks);
    return link === undefined
      ? { text, marks: normalizedMarks }
      : { text, marks: normalizedMarks, link };
  }

  static normalize(spans: readonly RichTextSpan[]): readonly RichTextSpan[] {
    const result: RichTextSpan[] = [];
    for (const span of spans) {
      if (span.text.length === 0) {
        continue;
      }
      const marks = RichTextInlineEngine.normalizeMarks(span.marks);
      const previous = result.at(-1);
      if (
        previous !== undefined &&
        RichTextInlineEngine.sameFormat(previous, { marks, link: span.link })
      ) {
        result[result.length - 1] = RichTextInlineEngine.createSpan(
          previous.text + span.text,
          marks,
          span.link,
        );
        continue;
      }
      result.push(
        span.marks === marks ? span : RichTextInlineEngine.createSpan(span.text, marks, span.link),
      );
    }
    return result;
  }

  static textOf(spans: readonly RichTextSpan[]): string {
    let text = "";
    for (const span of spans) {
      text += span.text;
    }
    return text;
  }

  static lengthOf(spans: readonly RichTextSpan[]): number {
    let length = 0;
    for (const span of spans) {
      length += span.text.length;
    }
    return length;
  }

  static slice(
    spans: readonly RichTextSpan[],
    start: number,
    end: number,
  ): readonly RichTextSpan[] {
    const safeStart = Math.max(0, start);
    const result: RichTextSpan[] = [];
    let cursor = 0;
    for (const span of spans) {
      const spanStart = cursor;
      const spanEnd = cursor + span.text.length;
      cursor = spanEnd;
      if (spanEnd <= safeStart || spanStart >= end) {
        continue;
      }
      const from = Math.max(0, safeStart - spanStart);
      const to = Math.min(span.text.length, end - spanStart);
      if (to > from) {
        result.push(
          from === 0 && to === span.text.length
            ? span
            : RichTextInlineEngine.createSpan(span.text.slice(from, to), span.marks, span.link),
        );
      }
    }
    return RichTextInlineEngine.normalize(result);
  }

  static concat(...parts: ReadonlyArray<readonly RichTextSpan[]>): readonly RichTextSpan[] {
    const merged: RichTextSpan[] = [];
    for (const part of parts) {
      merged.push(...part);
    }
    return RichTextInlineEngine.normalize(merged);
  }

  static insertSpans(
    spans: readonly RichTextSpan[],
    offset: number,
    inserted: readonly RichTextSpan[],
  ): readonly RichTextSpan[] {
    const length = RichTextInlineEngine.lengthOf(spans);
    return RichTextInlineEngine.concat(
      RichTextInlineEngine.slice(spans, 0, offset),
      inserted,
      RichTextInlineEngine.slice(spans, offset, length),
    );
  }

  static insertText(
    spans: readonly RichTextSpan[],
    offset: number,
    text: string,
    format: RichTextSpanFormat,
  ): readonly RichTextSpan[] {
    if (text.length === 0) {
      return spans;
    }
    return RichTextInlineEngine.insertSpans(spans, offset, [
      RichTextInlineEngine.createSpan(text, format.marks, format.link),
    ]);
  }

  static remove(
    spans: readonly RichTextSpan[],
    start: number,
    end: number,
  ): readonly RichTextSpan[] {
    if (end <= start) {
      return spans;
    }
    const length = RichTextInlineEngine.lengthOf(spans);
    return RichTextInlineEngine.concat(
      RichTextInlineEngine.slice(spans, 0, start),
      RichTextInlineEngine.slice(spans, end, length),
    );
  }

  /** The format of the character before `offset`, or after it when `offset` is 0. */
  static formatAt(spans: readonly RichTextSpan[], offset: number): RichTextSpanFormat {
    let cursor = 0;
    let lastSpan: RichTextSpan | undefined;
    for (const span of spans) {
      const spanEnd = cursor + span.text.length;
      if (offset === 0 && span.text.length > 0) {
        return { marks: span.marks, link: span.link };
      }
      if (offset > cursor && offset <= spanEnd) {
        return { marks: span.marks, link: span.link };
      }
      cursor = spanEnd;
      lastSpan = span;
    }
    return lastSpan === undefined ? { marks: [] } : { marks: lastSpan.marks, link: lastSpan.link };
  }

  /**
   * The format new text should take when typed at `offset`. Marks carry forward from the preceding
   * character, except `code` and links, which stop at their trailing edge so typing after them
   * produces plain text (matching Google Docs and Notion behavior).
   */
  static typingFormatAt(spans: readonly RichTextSpan[], offset: number): RichTextSpanFormat {
    if (offset === 0) {
      return { marks: [] };
    }
    const before = RichTextInlineEngine.formatAt(spans, offset);
    const length = RichTextInlineEngine.lengthOf(spans);
    if (offset >= length) {
      return { marks: before.marks.filter((mark) => mark !== "code") };
    }
    const after = RichTextInlineEngine.charFormatAt(spans, offset);
    const marks = before.marks.filter((mark) => mark !== "code" || after.marks.includes("code"));
    const link = before.link !== undefined && before.link === after.link ? before.link : undefined;
    return link === undefined ? { marks } : { marks, link };
  }

  /** The format of the character starting at `offset` (the character after the caret). */
  static charFormatAt(spans: readonly RichTextSpan[], offset: number): RichTextSpanFormat {
    let cursor = 0;
    for (const span of spans) {
      const spanEnd = cursor + span.text.length;
      if (offset >= cursor && offset < spanEnd) {
        return { marks: span.marks, link: span.link };
      }
      cursor = spanEnd;
    }
    return { marks: [] };
  }

  static hasMarkInRange(
    spans: readonly RichTextSpan[],
    start: number,
    end: number,
    mark: RichTextMark,
  ): boolean {
    const slice = RichTextInlineEngine.slice(spans, start, end);
    if (slice.length === 0) {
      return false;
    }
    return slice.every((span) => span.marks.includes(mark));
  }

  static marksInRange(
    spans: readonly RichTextSpan[],
    start: number,
    end: number,
  ): readonly RichTextMark[] {
    const slice = RichTextInlineEngine.slice(spans, start, end);
    if (slice.length === 0) {
      return [];
    }
    return RichTextInlineEngine.MARK_ORDER.filter((mark) =>
      slice.every((span) => span.marks.includes(mark)),
    );
  }

  static setMarkInRange(
    spans: readonly RichTextSpan[],
    start: number,
    end: number,
    mark: RichTextMark,
    enabled: boolean,
  ): readonly RichTextSpan[] {
    if (end <= start) {
      return spans;
    }
    const length = RichTextInlineEngine.lengthOf(spans);
    const middle = RichTextInlineEngine.slice(spans, start, end).map((span) => {
      const marks = enabled
        ? [...span.marks.filter((existing) => existing !== mark), mark]
        : span.marks.filter((existing) => existing !== mark);
      return RichTextInlineEngine.createSpan(span.text, marks, span.link);
    });
    return RichTextInlineEngine.concat(
      RichTextInlineEngine.slice(spans, 0, start),
      middle,
      RichTextInlineEngine.slice(spans, end, length),
    );
  }

  static setLinkInRange(
    spans: readonly RichTextSpan[],
    start: number,
    end: number,
    href: string | undefined,
  ): readonly RichTextSpan[] {
    if (end <= start) {
      return spans;
    }
    const length = RichTextInlineEngine.lengthOf(spans);
    const middle = RichTextInlineEngine.slice(spans, start, end).map((span) =>
      RichTextInlineEngine.createSpan(span.text, span.marks, href),
    );
    return RichTextInlineEngine.concat(
      RichTextInlineEngine.slice(spans, 0, start),
      middle,
      RichTextInlineEngine.slice(spans, end, length),
    );
  }

  static clearFormatting(
    spans: readonly RichTextSpan[],
    start: number,
    end: number,
  ): readonly RichTextSpan[] {
    if (end <= start) {
      return spans;
    }
    const length = RichTextInlineEngine.lengthOf(spans);
    const middle = RichTextInlineEngine.slice(spans, start, end).map((span) =>
      RichTextInlineEngine.createSpan(span.text, [], span.link),
    );
    return RichTextInlineEngine.concat(
      RichTextInlineEngine.slice(spans, 0, start),
      middle,
      RichTextInlineEngine.slice(spans, end, length),
    );
  }

  static stripFormatting(spans: readonly RichTextSpan[]): readonly RichTextSpan[] {
    const text = RichTextInlineEngine.textOf(spans);
    return text.length === 0 ? [] : [RichTextInlineEngine.createSpan(text, [])];
  }

  /** The full extent of the link touching `offset`, preferring the character before it. */
  static linkRangeAt(
    spans: readonly RichTextSpan[],
    offset: number,
  ): RichTextLinkRange | undefined {
    const ranges = RichTextInlineEngine.linkRanges(spans);
    const inside = ranges.find((range) => offset > range.start && offset < range.end);
    if (inside !== undefined) {
      return inside;
    }
    return (
      ranges.find((range) => offset === range.end) ?? ranges.find((range) => offset === range.start)
    );
  }

  static linkRanges(spans: readonly RichTextSpan[]): readonly RichTextLinkRange[] {
    const ranges: RichTextLinkRange[] = [];
    let cursor = 0;
    for (const span of spans) {
      const spanEnd = cursor + span.text.length;
      if (span.link !== undefined) {
        const previous = ranges.at(-1);
        if (previous?.end === cursor && previous.href === span.link) {
          ranges[ranges.length - 1] = { start: previous.start, end: spanEnd, href: span.link };
        } else {
          ranges.push({ start: cursor, end: spanEnd, href: span.link });
        }
      }
      cursor = spanEnd;
    }
    return ranges;
  }
}
