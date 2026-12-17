import type { RichTextDocument } from "./rich_text_document.js";
import type { RichTextSelection } from "./rich_text_selection.js";

export interface RichTextEditResult {
  readonly document: RichTextDocument;
  readonly selection: RichTextSelection;
}
