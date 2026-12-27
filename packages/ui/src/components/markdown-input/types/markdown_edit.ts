import type { MarkdownRange } from "./markdown_range.js";

/** A text, or one line of it, after a change. The range is what is selected then. */
export interface MarkdownEdit extends MarkdownRange {
  readonly value: string;
}
