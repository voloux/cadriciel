import { findMarkdownMarks } from "./find_markdown_marks.js";

import type { MarkdownInlineSegment } from "../types/markdown_inline_segment.js";

export function parseMarkdownInline(text: string): readonly MarkdownInlineSegment[] {
  const marks = findMarkdownMarks(text);
  const borders = marks.flatMap(({ marker, start, end }) => [
    start,
    start + marker.length,
    end - marker.length,
    end,
  ]);
  const starts = [...new Set([0, ...borders])];
  starts.sort((first, second) => first - second);
  const segments: MarkdownInlineSegment[] = [];

  for (const [index, start] of starts.entries()) {
    const end = starts[index + 1] ?? text.length;
    const around = marks.filter((mark) => mark.start <= start && start < mark.end);
    const isMarker = around.some(
      ({ marker, start: from, end: to }) =>
        start < from + marker.length || start >= to - marker.length,
    );
    if (start < end && !isMarker) {
      const markers = new Set(around.map(({ marker }) => marker));
      segments.push({
        id: `seg-${String(start)}`,
        text: text.slice(start, end),
        isBold: markers.has("**"),
        isItalic: markers.has("*"),
        isCode: markers.has("`"),
      });
    }
  }

  return segments;
}
