import { BaseController, LocaleNumberParser } from "@voloux/ui/core";

import { PaginationModel } from "../models/pagination_model.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { PaginationModelOptions } from "../types/pagination_model_options.js";
import type { PaginationState } from "../types/pagination_state.js";

export class PaginationController extends BaseController<PaginationState, PaginationModel> {
  constructor(modelOrOptions: PaginationModel | PaginationModelOptions) {
    super(
      modelOrOptions instanceof PaginationModel
        ? modelOrOptions
        : new PaginationModel(modelOrOptions),
    );
  }

  syncOptions(options: PaginationModelOptions): void {
    this.model.syncOptions(options);
  }

  /** Shows as many of the pages asked for as fit in this many pixels. */
  measureRoom(width: number): void {
    this.model.setRoom(width);
  }

  goToPage(
    nextPage: number,
    context: {
      readonly disabled: boolean;
      readonly onPageChange?: ((page: number) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): number | null {
    if (context.disabled) {
      return null;
    }
    const { safeTotalPages, clampedPage } = this.model.getState();
    const bounded = Math.max(1, Math.min(safeTotalPages, Math.floor(nextPage)));
    if (bounded === clampedPage) {
      return null;
    }
    context.onHaptic?.("selection");
    context.onPageChange?.(bounded);
    return bounded;
  }

  goPrevious(context: {
    readonly disabled: boolean;
    readonly onPageChange?: ((page: number) => void) | undefined;
    readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
  }): number | null {
    return this.goToPage(this.model.getState().clampedPage - 1, context);
  }

  goNext(context: {
    readonly disabled: boolean;
    readonly onPageChange?: ((page: number) => void) | undefined;
    readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
  }): number | null {
    return this.goToPage(this.model.getState().clampedPage + 1, context);
  }

  submitJump(
    rawValue: string,
    context: {
      readonly disabled: boolean;
      readonly onPageChange?: ((page: number) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    const parsed = Number.parseInt(LocaleNumberParser.normalizeUnicodeDigits(rawValue).trim(), 10);
    if (Number.isNaN(parsed)) {
      return;
    }
    this.goToPage(parsed, context);
    this.model.setJumpDraft("");
  }

  selectPageSize(
    size: number,
    context: {
      readonly disabled: boolean;
      readonly pageSize: number | undefined;
      readonly onPageSizeChange?: ((pageSize: number) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    if (context.disabled || size === context.pageSize) {
      return;
    }
    context.onHaptic?.("selection");
    context.onPageSizeChange?.(size);
  }

  setHoveredKey(key: string): void {
    this.model.setHoveredKey(key);
  }

  clearHoverAndPress(key: string): void {
    this.model.clearHoverAndPress(key);
  }

  setPressedKey(key: string): void {
    this.model.setPressedKey(key);
  }

  clearPressedKey(key: string): void {
    this.model.clearPressedKey(key);
  }

  setJumpDraft(draft: string): void {
    this.model.setJumpDraft(draft);
  }

  setJumpFocused(focused: boolean): void {
    this.model.setJumpFocused(focused);
  }
}
