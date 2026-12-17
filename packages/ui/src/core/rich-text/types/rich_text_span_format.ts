import type { RichTextMark } from "./rich_text_mark.js";

export interface RichTextSpanFormat {
  readonly marks: readonly RichTextMark[];
  readonly link?: string | undefined;
}
