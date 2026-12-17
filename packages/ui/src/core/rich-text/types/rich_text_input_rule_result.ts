import type { RichTextDocument } from "./rich_text_document.js";
import type { RichTextMark } from "./rich_text_mark.js";
import type { RichTextSelection } from "./rich_text_selection.js";

/** The outcome of an as-you-type Markdown shortcut, including the marks typing continues with. */
export interface RichTextInputRuleResult {
  readonly document: RichTextDocument;
  readonly selection: RichTextSelection;
  readonly storedMarks?: readonly RichTextMark[] | undefined;
}
