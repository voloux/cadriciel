import type { RichTextBlockType } from "./rich_text_block_type.js";
import type { RichTextMark } from "./rich_text_mark.js";

/** Formatting at the current selection, used to drive toolbar pressed states. */
export interface RichTextFormattingState {
  readonly marks: readonly RichTextMark[];
  readonly blockType: RichTextBlockType;
  readonly link?: string | undefined;
  readonly canIndent: boolean;
  readonly canOutdent: boolean;
  readonly inCodeBlock: boolean;
}
