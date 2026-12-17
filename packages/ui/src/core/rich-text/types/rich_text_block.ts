import type { RichTextBlockType } from "./rich_text_block_type.js";
import type { RichTextSpan } from "./rich_text_span.js";

/**
 * One editable block. Documents are a flat list of blocks: list nesting is expressed through
 * `indent`, which keeps every edit a local, predictable transform.
 */
export interface RichTextBlock {
  readonly id: string;
  readonly type: RichTextBlockType;
  readonly indent: number;
  readonly checked: boolean;
  readonly language: string;
  readonly spans: readonly RichTextSpan[];
}
