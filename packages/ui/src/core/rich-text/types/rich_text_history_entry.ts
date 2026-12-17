import type { RichTextDocument } from "./rich_text_document.js";
import type { RichTextSelection } from "./rich_text_selection.js";
import type { RichTextSourceSelection } from "./rich_text_source_selection.js";

export interface RichTextHistoryEntry {
  readonly document: RichTextDocument;
  readonly selection: RichTextSelection;
  readonly source: string;
  readonly sourceSelection: RichTextSourceSelection;
}
