import type { RichTextBlockType } from "./rich_text_block_type.js";
import type { RichTextMark } from "./rich_text_mark.js";

export interface RichTextClipboardWalkContext {
  readonly marks: ReadonlySet<RichTextMark>;
  readonly link: string | undefined;
  readonly listTypes: readonly RichTextBlockType[];
  readonly quote: boolean;
  readonly pre: boolean;
}
