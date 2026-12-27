import { BaseController, isBrowserShortcut } from "@voloux/ui/core";
import { DragOwnershipController } from "@voloux/ui/primitives";

import { DomInteractionController, ReleaseClickController } from "../../../shared/index.js";
import { RatingModel } from "../models/rating_model.js";

import type { RatingFillState } from "../types/rating_fill_state.js";
import type { RatingKeyEvent } from "../types/rating_key_event.js";
import type { RatingPointerEvent } from "../types/rating_pointer_event.js";
import type { RatingScrubSession } from "../types/rating_scrub_session.js";
import type { RatingState } from "../types/rating_state.js";
import type { RatingSyncOptions } from "../types/rating_sync_options.js";

export class RatingController extends BaseController<RatingState, RatingModel> {
  #onChange: ((value: number) => void) | undefined;
  #commitTimer: ReturnType<typeof setTimeout> | null = null;
  #pointerTargetValue: number | null = null;
  #scrubSession: RatingScrubSession | null = null;
  readonly #releaseClick = new ReleaseClickController();

  constructor(
    modelOrOptions?:
      | RatingModel
      | {
          readonly initialValue?: number | undefined;
          readonly controlled?: boolean | undefined;
          readonly max?: number | undefined;
          readonly allowHalf?: boolean | undefined;
          readonly readOnly?: boolean | undefined;
          readonly disabled?: boolean | undefined;
        },
  ) {
    super(
      modelOrOptions instanceof RatingModel
        ? modelOrOptions
        : new RatingModel(modelOrOptions ?? {}),
    );
  }

  static resolveFillState(
    currentValue: number,
    starNumber: number,
    allowHalf: boolean,
  ): RatingFillState {
    return RatingModel.resolveFillState(currentValue, starNumber, allowHalf);
  }

  static resolvePointerStarValue(
    event: RatingPointerEvent,
    starNumber: number,
    allowHalf: boolean,
    isRtl: boolean,
  ): number {
    if (!allowHalf || event.clientX === undefined) {
      return starNumber;
    }
    const rect = event.currentTarget?.getBoundingClientRect?.();
    if (rect === undefined || rect.width <= 0) {
      return starNumber;
    }
    const ratio = (event.clientX - rect.left) / rect.width;
    const isFirstHalf = isRtl ? ratio >= 0.5 : ratio < 0.5;
    return isFirstHalf ? starNumber - 0.5 : starNumber;
  }

  syncOptions(options: RatingSyncOptions): void {
    this.#onChange = options.onChange;
    this.model.syncExternal(options);
  }

  commitValue(nextRaw: number, onTactile?: () => void): number | null {
    const next = this.model.commitValue(nextRaw);
    if (next === null) {
      return null;
    }
    onTactile?.();
    this.#onChange?.(next);
    return next;
  }

  handleRootPointerDown(event: RatingPointerEvent, scrubEnabled: boolean): void {
    this.#releaseClick.end();
    if (
      !scrubEnabled ||
      event.clientX === undefined ||
      DragOwnershipController.isSecondaryPress(event)
    ) {
      return;
    }
    this.#scrubSession = {
      pointerId: event.pointerId ?? 1,
      startX: event.clientX,
      activated: false,
      lastValue: this.model.getState().value,
    };
  }

  handleRootPointerMove(
    event: RatingPointerEvent,
    options: {
      readonly scrubEnabled: boolean;
      readonly isRtl: boolean;
      readonly onTactile?: (() => void) | undefined;
    },
  ): void {
    const session = this.#scrubSession;
    const pointerId = event.pointerId ?? 1;
    if (
      !options.scrubEnabled ||
      session === null ||
      session.pointerId !== pointerId ||
      event.clientX === undefined
    ) {
      return;
    }
    if (!session.activated) {
      if (Math.abs(event.clientX - session.startX) < 3) {
        return;
      }
      session.activated = true;
      DomInteractionController.safeSetPointerCapture(event.currentTarget, session.pointerId);
    }
    const next = this.#resolveScrubValueFromRoot(event, options.isRtl);
    if (next !== null && next !== session.lastValue) {
      session.lastValue = next;
      this.model.setHoverValue(next);
      this.commitValue(next, options.onTactile);
    }
  }

  handleRootPointerEnd(event: RatingPointerEvent): void {
    const session = this.#scrubSession;
    const pointerId = event.pointerId ?? 1;
    if (session === null || session.pointerId !== pointerId) {
      return;
    }
    if (session.activated) {
      DomInteractionController.safeReleasePointerCapture(event.currentTarget, session.pointerId);
      this.#releaseClick.expect(event);
      this.#pointerTargetValue = null;
      this.model.setHoverValue(null);
    }
    this.#scrubSession = null;
  }

  handleKeyDown(event: RatingKeyEvent, isRtl: boolean, onTactile?: () => void): void {
    const state = this.model.getState();
    if (!this.model.isInteractive() || isBrowserShortcut(event)) {
      return;
    }
    const horizontalDelta = isRtl ? -state.step : state.step;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      this.commitValue(state.value + horizontalDelta, onTactile);
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      this.commitValue(state.value - horizontalDelta, onTactile);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      this.commitValue(state.value + state.step, onTactile);
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      this.commitValue(state.value - state.step, onTactile);
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      this.commitValue(0, onTactile);
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      this.commitValue(state.max, onTactile);
    }
  }

  handleStarPointerDown(event: RatingPointerEvent, starNumber: number, isRtl: boolean): void {
    this.#pointerTargetValue = RatingController.resolvePointerStarValue(
      event,
      starNumber,
      this.model.getState().allowHalf,
      isRtl,
    );
  }

  handleStarPointerMove(event: RatingPointerEvent, starNumber: number, isRtl: boolean): void {
    const target = RatingController.resolvePointerStarValue(
      event,
      starNumber,
      this.model.getState().allowHalf,
      isRtl,
    );
    this.model.setHoverValue(target);
  }

  handleStarPress(starNumber: number, onTactile?: () => void): void {
    if (this.#releaseClick.consumeClick()) {
      return;
    }
    if (!this.model.isInteractive()) {
      return;
    }
    if (this.#commitTimer !== null) {
      clearTimeout(this.#commitTimer);
    }
    this.model.setCommittedStar(starNumber);
    this.#commitTimer = setTimeout(() => {
      this.#commitTimer = null;
      this.model.setCommittedStar(null);
    }, 260);

    const state = this.model.getState();
    const pointerTarget = this.#pointerTargetValue;
    this.#pointerTargetValue = null;
    if (state.allowHalf && pointerTarget !== null) {
      this.commitValue(pointerTarget, onTactile);
      return;
    }
    if (state.allowHalf && state.value === starNumber) {
      this.commitValue(starNumber - 0.5, onTactile);
      return;
    }
    this.commitValue(starNumber, onTactile);
  }

  handleFocus(focusVisible: boolean): void {
    this.model.setFocused(focusVisible);
  }

  handleBlur(): void {
    this.model.setFocused(false);
  }

  handlePointerLeave(): void {
    this.model.setHoverValue(null);
  }

  /** A finger does not hover. */
  handleStarPointerEnter(event: RatingPointerEvent, starNumber: number): void {
    if (event.pointerType !== "touch") {
      this.model.setHoverValueIfEmpty(starNumber);
    }
  }

  handleStarPointerLeave(event: RatingPointerEvent, starNumber: number): void {
    if (event.pointerType !== "touch") {
      this.model.clearHoverForStar(starNumber);
    }
  }

  #resolveScrubValueFromRoot(event: RatingPointerEvent, isRtl: boolean): number | null {
    if (event.clientX === undefined) {
      return null;
    }
    const rect = event.currentTarget?.getBoundingClientRect?.();
    if (rect === undefined || rect.width <= 0) {
      return null;
    }
    const state = this.model.getState();
    const rawRatio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const ratio = isRtl ? 1 - rawRatio : rawRatio;
    if (ratio <= 0.02) {
      return 0;
    }
    const rawSteps = Math.ceil((ratio * state.max) / state.step);
    return RatingModel.clampRating(rawSteps * state.step, state.max, state.step);
  }

  protected override onUnmount(): void {
    if (this.#commitTimer !== null) {
      clearTimeout(this.#commitTimer);
      this.#commitTimer = null;
    }
    this.#scrubSession = null;
    this.#pointerTargetValue = null;
    this.#releaseClick.end();
  }
}
