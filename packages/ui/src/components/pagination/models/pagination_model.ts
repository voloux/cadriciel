import { BaseModel, ViewportWindowController } from "@voloux/ui/core";

import { PaginationFit } from "../utils/pagination_fit.js";

import type { PaginationModelOptions } from "../types/pagination_model_options.js";
import type { PaginationState } from "../types/pagination_state.js";
import type { PaginationWindowEntry } from "../types/pagination_window_entry.js";

export class PaginationModel extends BaseModel<PaginationState> {
  #options: PaginationModelOptions;
  #room: number | undefined;

  constructor(options: PaginationModelOptions) {
    super({
      ...PaginationModel.#resolvePages(options, undefined),
      hoveredKey: null,
      pressedKey: null,
      jumpDraft: "",
      jumpFocused: false,
    });
    this.#options = options;
  }

  static #resolvePages(
    options: PaginationModelOptions,
    room: number | undefined,
  ): Pick<
    PaginationState,
    "safeTotalPages" | "clampedPage" | "windowEntries" | "fullWidth" | "fitsPages"
  > {
    const { siblingCount, boundaryCount, metrics } = options;
    const totalPages = Math.max(1, Math.floor(options.totalPages));
    const clampedPage = Math.max(1, Math.min(totalPages, Math.floor(options.page)));
    const fit = metrics && { totalPages, siblingCount, boundaryCount, metrics };
    const fullWidth = fit === undefined ? 0 : PaginationFit.resolveWidth(fit);
    const size =
      fit === undefined || room === undefined || fullWidth <= room
        ? { siblingCount, boundaryCount }
        : PaginationFit.resolveWindow(fit, room);
    return {
      safeTotalPages: totalPages,
      clampedPage,
      windowEntries:
        size === undefined
          ? []
          : PaginationModel.#buildWindowEntries(
              clampedPage,
              totalPages,
              size.siblingCount,
              size.boundaryCount,
            ),
      fullWidth,
      fitsPages: size !== undefined,
    };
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
    this.#options = options;
    this.syncStateSilent((current) => ({
      ...current,
      ...PaginationModel.#resolvePages(options, this.#room),
    }));
  }

  setRoom(width: number): void {
    if (width <= 0) {
      return;
    }
    // Browsers round widths, so a row can measure slightly less than it asked for.
    this.#room = width + 0.5;
    this.updateState((prev) => ({
      ...prev,
      ...PaginationModel.#resolvePages(this.#options, this.#room),
    }));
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
