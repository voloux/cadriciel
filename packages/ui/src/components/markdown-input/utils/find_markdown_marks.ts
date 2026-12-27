import type { MarkdownMark } from "../types/markdown_mark.js";
import type { MarkdownRange } from "../types/markdown_range.js";

/** Finds what is bold, italic, or code in a line. Stars between spaces, as in `2 * 3`, are none. */
export function findMarkdownMarks(line: string): readonly MarkdownMark[] {
  const marks: MarkdownMark[] = [];
  const openStars: MarkdownRange[] = [];
  for (const { 0: found, index } of line.matchAll(/`[^`]+`|\*+/gu)) {
    const end = index + found.length;
    if (found.startsWith("`")) {
      marks.push({ marker: "`", start: index, end });
      continue;
    }
    let start = index;
    if (/\S/u.test(line[index - 1] ?? " ")) {
      // Stars behind a text end what the nearest open ones have begun, two of them bold text.
      for (let open = openStars.pop(); open !== undefined; open = openStars.pop()) {
        const length = Math.min(open.end - open.start, end - start, 2);
        const openEnd = open.end - length;
        marks.push({ marker: "*".repeat(length), start: openEnd, end: start + length });
        start += length;
        if (open.start < openEnd) {
          openStars.push({ start: open.start, end: openEnd });
        }
        if (start === end) {
          break;
        }
      }
    }
    if (start < end && /\S/u.test(line[end] ?? " ")) {
      openStars.push({ start, end });
    }
  }
  return marks;
}
