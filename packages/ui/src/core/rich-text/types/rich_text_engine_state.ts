import type { RichTextDocument } from "./rich_text_document.js";
import type { RichTextFormattingState } from "./rich_text_formatting_state.js";
import type { RichTextInputMode } from "./rich_text_input_mode.js";
import type { RichTextMark } from "./rich_text_mark.js";
import type { RichTextSelection } from "./rich_text_selection.js";
import type { RichTextSourceSegment } from "./rich_text_source_segment.js";
import type { RichTextSourceSelection } from "./rich_text_source_selection.js";

export interface RichTextEngineState {
  readonly mode: RichTextInputMode;
  readonly document: RichTextDocument;
  readonly selection: RichTextSelection;
  /** Marks queued by a collapsed toolbar toggle; applied to the next typed text. */
  readonly storedMarks: readonly RichTextMark[] | null;
  readonly source: string;
  readonly sourceSelection: RichTextSourceSelection;
  readonly segments: readonly RichTextSourceSegment[];
  readonly formatting: RichTextFormattingState;
  readonly slashQuery: string | null;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly composing: boolean;
  /** Bumped to remount blocks whose DOM the browser mutated (IME composition, fallbacks). */
  readonly renderKey: number;
  /** Bumped on every content change. */
  readonly revision: number;
  readonly disabled: boolean;
  readonly readOnly: boolean;
}
