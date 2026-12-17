import type { RichTextSourceSelection } from "./rich_text_source_selection.js";

export interface RichTextSourceEdit {
  readonly source: string;
  readonly selection: RichTextSourceSelection;
}
