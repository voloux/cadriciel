import type { RichTextInlineToken } from "./rich_text_inline_token.js";
import type { RichTextMark } from "./rich_text_mark.js";

export interface RichTextInlineNode {
  kind: "text" | "syntax" | "delim" | "tag" | "group";
  text: string;
  sourceStart: number;
  sourceEnd: number;
  marks: Set<RichTextMark>;
  link: string | undefined;
  // Delimiter runs (`*`, `_`, `~`).
  char: string;
  count: number;
  consumedLeft: number;
  consumedRight: number;
  canOpen: boolean;
  canClose: boolean;
  active: boolean;
  // HTML mark tags (`<u>`, `</strong>`, ...).
  tagMark: RichTextMark | undefined;
  tagClosing: boolean;
  // Nested link content.
  children: readonly RichTextInlineToken[];
}
