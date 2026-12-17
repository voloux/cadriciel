import type { RichTextDocument } from "./rich_text_document.js";
import type { RichTextHistoryEntry } from "./rich_text_history_entry.js";
import type { RichTextSelection } from "./rich_text_selection.js";

export interface RichTextPendingRuleRevert {
  readonly before: RichTextHistoryEntry;
  readonly document: RichTextDocument;
  readonly selection: RichTextSelection;
}
