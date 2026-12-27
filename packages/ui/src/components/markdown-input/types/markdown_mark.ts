import type { MarkdownRange } from "./markdown_range.js";

/** A marked part of a line, with the marks at both ends of it. */
export interface MarkdownMark extends MarkdownRange {
  /** `**` for bold text, `*` for italic text, and a backtick for code. */
  readonly marker: string;
}
