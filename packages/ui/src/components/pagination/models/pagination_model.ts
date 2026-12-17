import { BaseModel, ViewportWindowController } from "@voloux/ui/core";

import type { PaginationModelOptions } from "../types/pagination_model_options.js";
import type { PaginationState } from "../types/pagination_state.js";
import type { PaginationWindowEntry } from "../types/pagination_window_entry.js";

export class PaginationModel extends BaseModel<PaginationState> {
  #siblingCount: number | undefined;
  #boundaryCount: number | undefined;

  constructor(options: PaginationModelOptions) {
    const safeTotalPages = Math.max(1, Math.floor(options.totalPages));
    const clampedPage = Math.max(1, Math.min(safeTotalPages, Math.floor(options.page)));
    super({
      safeTotalPages,
      clampedPage,
      windowEntries: PaginationModel.#buildWindowEntries(
        clampedPage,
        safeTotalPages,
        options.siblingCount,
        options.boundaryCount,
      ),
      hoveredKey: null,
      pressedKey: null,
      jumpDraft: "",
      jumpFocused: false,
    });
    this.#siblingCount = options.siblingCount;
    this.#boundaryCount = options.boundaryCount;
  }

  static #buildWindowEntries(
    currentPage: number,
    totalPages: number,
    siblingCount: number | undefined,
    boundaryCount: number | undefined,
  ): readonly PaginationWindowEntry[] {
    const items = ViewportWindowController.createPaginationWindow({
      currentPage,
      totalPages,
      siblingCount,
      boundaryCount,
    });
    const entries: PaginationWindowEntry[] = [];
    let ellipsisCount = 0;

    for (const item of items) {
      if (item === "ellipsis") {
        ellipsisCount += 1;
        entries.push({
          key: ellipsisCount === 1 ? "ellipsis-start" : `ellipsis-${String(ellipsisCount)}`,
          value: "ellipsis",
        });
      } else {
        entries.push({ key: `page-${String(item)}`, value: item });
      }
    }

    return entries;
  }

  syncOptions(options: PaginationModelOptions): void {
    const prev = this.getState();
    const safeTotalPages = Math.max(1, Math.floor(options.totalPages));
    const clampedPage = Math.max(1, Math.min(safeTotalPages, Math.floor(options.page)));
    if (
      prev.safeTotalPages === safeTotalPages &&
      prev.clampedPage === clampedPage &&
      this.#siblingCount === options.siblingCount &&
      this.#boundaryCount === options.boundaryCount
    ) {
      return;
    }
    this.#siblingCount = options.siblingCount;
    this.#boundaryCount = options.boundaryCount;
    const windowEntries = PaginationModel.#buildWindowEntries(
      clampedPage,
      safeTotalPages,
      options.siblingCount,
      options.boundaryCount,
    );
    this.syncStateSilent((current) => ({ ...current, safeTotalPages, clampedPage, windowEntries }));
  }

  setHoveredKey(hoveredKey: string | null): void {
    this.updateState((prev) => (prev.hoveredKey === hoveredKey ? prev : { ...prev, hoveredKey }));
  }

  clearHoveredKey(key: string): void {
    this.updateState((prev) => (prev.hoveredKey === key ? { ...prev, hoveredKey: null } : prev));
  }

  setPressedKey(pressedKey: string | null): void {
    this.updateState((prev) => (prev.pressedKey === pressedKey ? prev : { ...prev, pressedKey }));
  }

  clearPressedKey(key: string): void {
    this.updateState((prev) => (prev.pressedKey === key ? { ...prev, pressedKey: null } : prev));
  }

  clearHoverAndPress(key: string): void {
    this.updateState((prev) => {
      const nextHovered = prev.hoveredKey === key ? null : prev.hoveredKey;
      const nextPressed = prev.pressedKey === key ? null : prev.pressedKey;
      if (nextHovered === prev.hoveredKey && nextPressed === prev.pressedKey) {
        return prev;
      }
      return { ...prev, hoveredKey: nextHovered, pressedKey: nextPressed };
    });
  }

  setJumpDraft(jumpDraft: string): void {
    this.updateState((prev) => (prev.jumpDraft === jumpDraft ? prev : { ...prev, jumpDraft }));
  }

  setJumpFocused(jumpFocused: boolean): void {
    this.updateState((prev) =>
      prev.jumpFocused === jumpFocused ? prev : { ...prev, jumpFocused },
    );
  }
}
