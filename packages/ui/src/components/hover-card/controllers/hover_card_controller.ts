import { createOpenChangeDetails, DisclosureController } from "@voloux/ui/core";

import { HoverCardModel } from "../models/hover_card_model.js";

import type { OpenChangeDetails, OpenChangeReason } from "@voloux/ui/core";

import type { HoverCardDisclosureOptions } from "../types/hover_card_disclosure_options.js";

export class HoverCardController extends DisclosureController {
  readonly #cardModel: HoverCardModel;
  #isControlled = false;
  #disabled = false;
  #openDelayMs = 300;
  #closeDelayMs = 200;
  #onOpenChange: ((open: boolean, details?: OpenChangeDetails) => void) | undefined;
  #openTimer: ReturnType<typeof setTimeout> | null = null;
  #closeTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(modelOrOpen?: HoverCardModel | boolean) {
    const model =
      modelOrOpen instanceof HoverCardModel
        ? modelOrOpen
        : new HoverCardModel(modelOrOpen === true);
    super(model);
    this.#cardModel = model;
  }

  syncOptions(options: HoverCardDisclosureOptions): void {
    this.#isControlled = options.open !== undefined;
    this.#disabled = options.disabled;
    this.#openDelayMs = options.openDelayMs;
    this.#closeDelayMs = options.closeDelayMs;
    this.#onOpenChange = options.onOpenChange;
    this.#cardModel.syncControlledOpen(options.open);
  }

  isCardOpen(): boolean {
    return this.#cardModel.isCardOpen();
  }

  clearTimers(): void {
    if (this.#openTimer !== null) {
      clearTimeout(this.#openTimer);
      this.#openTimer = null;
    }
    if (this.#closeTimer !== null) {
      clearTimeout(this.#closeTimer);
      this.#closeTimer = null;
    }
  }

  setOpenState(nextOpen: boolean, reason: OpenChangeReason = "programmatic"): void {
    if (this.isCardOpen() === nextOpen) {
      return;
    }
    const details = createOpenChangeDetails(reason);
    this.#onOpenChange?.(nextOpen, details);
    if (details.isCanceled) {
      return;
    }
    if (!this.#isControlled) {
      if (nextOpen) {
        this.open(HoverCardModel.CARD_ID);
      } else {
        this.close(HoverCardModel.CARD_ID);
      }
    }
  }

  scheduleOpen(): void {
    if (this.#disabled) {
      return;
    }
    if (this.#closeTimer !== null) {
      clearTimeout(this.#closeTimer);
      this.#closeTimer = null;
    }
    if (this.#openDelayMs <= 0) {
      this.setOpenState(true, "hover");
      return;
    }
    if (this.#openTimer !== null) {
      clearTimeout(this.#openTimer);
    }
    this.#openTimer = setTimeout(() => {
      this.#openTimer = null;
      this.setOpenState(true, "hover");
    }, this.#openDelayMs);
  }

  scheduleClose(): void {
    if (this.#openTimer !== null) {
      clearTimeout(this.#openTimer);
      this.#openTimer = null;
    }
    if (this.#closeDelayMs <= 0) {
      this.setOpenState(false, "hover");
      return;
    }
    if (this.#closeTimer !== null) {
      clearTimeout(this.#closeTimer);
    }
    this.#closeTimer = setTimeout(() => {
      this.#closeTimer = null;
      this.setOpenState(false, "hover");
    }, this.#closeDelayMs);
  }

  cancelClose(): void {
    if (this.#closeTimer !== null) {
      clearTimeout(this.#closeTimer);
      this.#closeTimer = null;
    }
  }

  handleFocus(): void {
    if (this.#disabled) {
      return;
    }
    this.clearTimers();
    this.setOpenState(true, "focus");
  }

  closeImmediately(reason: OpenChangeReason = "escape-key"): void {
    this.clearTimers();
    this.setOpenState(false, reason);
  }

  protected override onUnmount(): void {
    this.clearTimers();
  }
}
