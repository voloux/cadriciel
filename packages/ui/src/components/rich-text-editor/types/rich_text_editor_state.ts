import type { RichTextLinkDraft } from "./rich_text_link_draft.js";

export interface RichTextEditorState {
  readonly focused: boolean;
  readonly disabled: boolean;
  readonly readOnly: boolean;
  readonly invalid: boolean;
  /** Highlighted slash menu row, valid only while `slashIndexQuery` matches the live query. */
  readonly activeSlashIndex: number;
  readonly slashIndexQuery: string | null;
  /** Position key of a slash trigger the user dismissed with Escape. */
  readonly dismissedSlashKey: string | null;
  readonly linkDraft: RichTextLinkDraft | null;
  readonly hoveredControl: string | null;
  readonly pressedControl: string | null;
  /** The toolbar button that owns the roving tab stop. */
  readonly toolbarFocusIndex: number;
}
