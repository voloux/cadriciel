import {
  createOpenChangeDetails,
  DisclosureController,
  TooltipGroupController,
} from "@voloux/ui/core";

import { sharedTooltipGroup } from "../constants/shared_tooltip_group.js";
import { TooltipModel } from "../models/tooltip_model.js";

import type { OpenChangeDetails, OpenChangeReason } from "@voloux/ui/core";

import type { TooltipKeyEvent } from "../types/tooltip_key_event.js";
import type { TooltipSyncOptions } from "../types/tooltip_sync_options.js";

export class TooltipController extends DisclosureController {
  readonly #tooltipModel: TooltipModel;
  #groupController: TooltipGroupController = sharedTooltipGroup;
  #contextGroup: TooltipGroupController | null = null;
  #customDelayMs: number | undefined;
  #tooltipId = "tooltip";
  #isControlled = false;
  #disabled = false;
  #openedInstantly = false;
  #onOpenChange: ((open: boolean, details?: OpenChangeDetails) => void) | undefined;
  #timer: ReturnType<typeof setTimeout> | null = null;

  constructor(modelOrOpen?: TooltipModel | boolean) {
    const model =
      modelOrOpen instanceof TooltipModel ? modelOrOpen : new TooltipModel(modelOrOpen === true);
    super(model);
    this.#tooltipModel = model;
  }

  syncOptions(options: TooltipSyncOptions): void {
    this.#tooltipId = options.tooltipId;
    this.#isControlled = options.controlledOpen !== undefined;
    this.#disabled = options.disabled;
    this.#onOpenChange = options.onOpenChange;
    this.#tooltipModel.syncControlledOpen(options.controlledOpen);

    const nextContextGroup = options.groupController ?? null;
    if (this.#customDelayMs !== options.delayMs || this.#contextGroup !== nextContextGroup) {
      this.#customDelayMs = options.delayMs;
      this.#contextGroup = nextContextGroup;
      if (options.delayMs !== undefined) {
        this.#groupController = new TooltipGroupController({ warmupDelayMs: options.delayMs });
      } else {
        this.#groupController = nextContextGroup ?? sharedTooltipGroup;
      }
    }
  }

  isTooltipOpen(): boolean {
    return !this.#disabled && this.#tooltipModel.isTooltipOpen();
  }

  wasOpenedInstantly(): boolean {
    return this.#openedInstantly;
  }

  clearPendingTimer(): void {
    if (this.#timer !== null) {
      clearTimeout(this.#timer);
      this.#timer = null;
    }
  }

  handleEnter(reason: OpenChangeReason = "hover"): void {
    if (this.#disabled) {
      return;
    }
    this.clearPendingTimer();
    const now = Date.now();
    const isWarmGroup = this.#contextGroup === null && TooltipModel.isWithinWarmWindow(now);
    const decision = this.#groupController.enter(this.#tooltipId, now);
    if (isWarmGroup || decision.openImmediately || decision.delayMs <= 0) {
      this.#openedInstantly = isWarmGroup || decision.openImmediately;
      this.#groupController.commitOpen(this.#tooltipId, now);
      this.#notifyAndSetOpen(true, reason);
      return;
    }
    this.#openedInstantly = false;
    const targetId = this.#tooltipId;
    const group = this.#groupController;
    this.#timer = setTimeout(() => {
      this.#timer = null;
      const committed = group.commitOpen(targetId, Date.now());
      if (committed === targetId) {
        this.#notifyAndSetOpen(true, reason);
      }
    }, decision.delayMs);
  }

  handleLeave(reason: OpenChangeReason = "hover"): void {
    this.clearPendingTimer();
    const now = Date.now();
    const wasOpen = this.isTooltipOpen();
    this.#groupController.leave(this.#tooltipId, now);
    if (wasOpen && this.#contextGroup === null) {
      TooltipModel.recordCloseTimestamp(now);
    }
    this.#openedInstantly = false;
    if (wasOpen) {
      this.#notifyAndSetOpen(false, reason);
    }
  }

  handleKeyDown(event: TooltipKeyEvent): void {
    if (event.key === "Escape" && this.isTooltipOpen()) {
      this.handleLeave("escape-key");
    }
  }

  #notifyAndSetOpen(nextOpen: boolean, reason: OpenChangeReason): void {
    const details = createOpenChangeDetails(reason);
    this.#onOpenChange?.(nextOpen, details);
    if (details.isCanceled || this.#isControlled) {
      return;
    }
    if (nextOpen) {
      this.open(TooltipModel.TOOLTIP_ID);
    } else {
      this.close(TooltipModel.TOOLTIP_ID);
    }
  }

  protected override onUnmount(): void {
    this.clearPendingTimer();
    this.#groupController.leave(this.#tooltipId, Date.now());
  }
}
