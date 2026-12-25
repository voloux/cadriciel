import type { PaginationWindowEntry } from "./pagination_window_entry.js";

export interface PaginationState {
  readonly safeTotalPages: number;
  readonly clampedPage: number;
  readonly windowEntries: readonly PaginationWindowEntry[];
  /** The width of the row with all the pages asked for, in pixels. */
  readonly fullWidth: number;
  /** Whether there is room for page buttons at all, or only for "5 / 10". */
  readonly fitsPages: boolean;
  readonly hoveredKey: string | null;
  readonly pressedKey: string | null;
  readonly jumpDraft: string;
  readonly jumpFocused: boolean;
}
