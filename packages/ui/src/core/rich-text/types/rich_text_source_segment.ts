import type { RichTextBlockType } from "./rich_text_block_type.js";
import type { RichTextMark } from "./rich_text_mark.js";

/** A styled slice of Markdown source used to render live formatting in source mode. */
export interface RichTextSourceSegment {
  readonly start: number;
  readonly end: number;
  readonly text: string;
  readonly blockType: RichTextBlockType;
  readonly marks: readonly RichTextMark[];
  readonly syntax: boolean;
  readonly link?: string | undefined;
}
