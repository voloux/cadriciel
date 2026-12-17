import type { PaginationWindowEntry } from "./pagination_window_entry.js";

export interface PaginationState {
  readonly safeTotalPages: number;
  readonly clampedPage: number;
  readonly windowEntries: readonly PaginationWindowEntry[];
  readonly hoveredKey: string | null;
  readonly pressedKey: string | null;
  readonly jumpDraft: string;
  readonly jumpFocused: boolean;
}
