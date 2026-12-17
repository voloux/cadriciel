import { BaseController } from "@voloux/ui/core";

import { ClipboardModel } from "../models/clipboard_model.js";

import type { ClipboardState } from "../types/clipboard_state.js";

export class ClipboardController extends BaseController<ClipboardState, ClipboardModel> {
  static readonly DEFAULT_RESET_MS = ClipboardModel.DEFAULT_RESET_MS;
  static #hasWarnedAboutMissingAdapter = false;

  #resetDelayMs: number;
  #timer: ReturnType<typeof setTimeout> | null = null;

  constructor(resetDelayMs: number = ClipboardController.DEFAULT_RESET_MS) {
    super(new ClipboardModel(false));
    this.#resetDelayMs = resetDelayMs;
  }

  syncResetDelay(resetDelayMs: number): void {
    this.#resetDelayMs = resetDelayMs;
  }

  async copyWithWriter(
    text: string,
    writer: ((value: string) => unknown) | null,
    options?: { readonly rejectEmpty?: boolean; readonly warnIfMissing?: boolean },
  ): Promise<boolean> {
    if (options?.rejectEmpty === true && text.length === 0) {
      return false;
    }

    if (writer === null) {
      if (options?.warnIfMissing === true && !ClipboardController.#hasWarnedAboutMissingAdapter) {
        ClipboardController.#hasWarnedAboutMissingAdapter = true;
        console.warn(
          "[voloux] Copy was requested but no clipboard adapter is available. Provide one with <ClipboardAdapterContext value={{ writeText }}> at the app root.",
        );
      }
      return false;
    }

    try {
      await Promise.resolve(writer(text));
    } catch {
      return false;
    }

    this.model.setCopied(true);
    this.#clearTimer();
    this.#timer = setTimeout(() => {
      this.model.setCopied(false);
      this.#timer = null;
    }, this.#resetDelayMs);
    return true;
  }

  protected override onUnmount(): void {
    this.#clearTimer();
  }

  #clearTimer(): void {
    if (this.#timer !== null) {
      clearTimeout(this.#timer);
      this.#timer = null;
    }
  }
}
