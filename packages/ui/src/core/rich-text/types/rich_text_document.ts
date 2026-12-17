import type { RichTextBlock } from "./rich_text_block.js";

export interface RichTextDocument {
  readonly blocks: readonly RichTextBlock[];
}
