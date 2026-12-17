import type { RichTextMark } from "./rich_text_mark.js";

/** A run of text that shares one set of inline marks and an optional link target. */
export interface RichTextSpan {
  readonly text: string;
  readonly marks: readonly RichTextMark[];
  readonly link?: string | undefined;
}
