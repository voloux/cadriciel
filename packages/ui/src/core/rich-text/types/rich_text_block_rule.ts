import type { RichTextBlockType } from "./rich_text_block_type.js";

export interface RichTextBlockRule {
  readonly pattern: RegExp;
  readonly resolve: (match: RegExpExecArray) => {
    readonly type: RichTextBlockType;
    readonly checked?: boolean | undefined;
    readonly language?: string | undefined;
  };
}
