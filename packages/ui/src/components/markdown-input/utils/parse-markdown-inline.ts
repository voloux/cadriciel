import type { MarkdownInlineSegment } from "../types/markdown-inline-segment.js";

const INLINE_PATTERN = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;

export function parseMarkdownInline(text: string): readonly MarkdownInlineSegment[] {
  const segments: MarkdownInlineSegment[] = [];
  let lastIndex = 0;
  let segmentIndex = 0;

  for (const match of text.matchAll(INLINE_PATTERN)) {
    const token = match[0];
    const start = match.index;

    if (start > lastIndex) {
      segmentIndex += 1;
      segments.push({
        id: `seg-${String(segmentIndex)}`,
        kind: "text",
        text: text.slice(lastIndex, start),
      });
    }

    segmentIndex += 1;
    if (token.startsWith("**") && token.endsWith("**")) {
      segments.push({ id: `seg-${String(segmentIndex)}`, kind: "bold", text: token.slice(2, -2) });
    } else if (token.startsWith("*") && token.endsWith("*")) {
      segments.push({
        id: `seg-${String(segmentIndex)}`,
        kind: "italic",
        text: token.slice(1, -1),
      });
    } else {
      segments.push({ id: `seg-${String(segmentIndex)}`, kind: "code", text: token.slice(1, -1) });
    }

    lastIndex = start + token.length;
  }

  if (lastIndex < text.length) {
    segmentIndex += 1;
    segments.push({ id: `seg-${String(segmentIndex)}`, kind: "text", text: text.slice(lastIndex) });
  }

  return segments;
}
