import type { RichTextMark } from "./rich_text_mark.js";

export interface RichTextInlineRule {
  readonly pattern: RegExp;
  readonly delimiter: number;
  readonly mark: RichTextMark;
}
