import type { RichTextBlockType } from "./rich_text_block_type.js";
import type { RichTextSpan } from "./rich_text_span.js";

export interface RichTextClipboardPendingBlock {
  type: RichTextBlockType;
  indent: number;
  checked: boolean;
  language: string;
  spans: RichTextSpan[];
  sawBreak: boolean;
}
