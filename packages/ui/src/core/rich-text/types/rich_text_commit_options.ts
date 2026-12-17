import type { RichTextEditKind } from "./rich_text_edit_kind.js";
import type { RichTextMark } from "./rich_text_mark.js";

export interface RichTextCommitOptions {
  readonly kind: RichTextEditKind;
  readonly storedMarks?: readonly RichTextMark[] | null | undefined;
  readonly breaksGroup?: boolean | undefined;
  readonly bumpRenderKey?: boolean | undefined;
  readonly keepRuleRevert?: boolean | undefined;
}
