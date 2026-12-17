import type { RichTextMark } from "./rich_text_mark.js";

/**
 * A tokenized slice of Markdown inline source. `syntax` tokens are delimiters (such as `**`) and
 * `text` tokens carry decoded content with the marks active at that point.
 */
export interface RichTextInlineToken {
  readonly kind: "text" | "syntax";
  readonly text: string;
  readonly sourceStart: number;
  readonly sourceEnd: number;
  readonly marks: readonly RichTextMark[];
  readonly link?: string | undefined;
}
