import type { RichTextBlockType } from "./rich_text_block_type.js";

/** A list item whose continuation lines are still being collected by the Markdown parser. */
export interface RichTextMarkdownPendingList {
  readonly type: RichTextBlockType;
  readonly indent: number;
  readonly checked: boolean;
  readonly contentColumn: number;
  readonly lines: string[];
}
