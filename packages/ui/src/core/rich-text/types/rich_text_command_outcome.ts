import type { RichTextEditResult } from "./rich_text_edit_result.js";
import type { RichTextMark } from "./rich_text_mark.js";

/** What a command resolves to before it is committed: a document edit or queued typing marks. */
export type RichTextCommandOutcome =
  | {
      readonly kind: "edit";
      readonly result: RichTextEditResult;
      readonly storedMarks?: readonly RichTextMark[] | undefined;
    }
  | { readonly kind: "storedMarks"; readonly marks: readonly RichTextMark[] }
  | { readonly kind: "none" };
