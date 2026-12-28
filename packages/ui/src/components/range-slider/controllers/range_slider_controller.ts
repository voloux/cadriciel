import { BaseController, RangeController, isBrowserShortcut } from "@voloux/ui/core";
import { DragOwnershipController } from "@voloux/ui/primitives";

import { DomInteractionController } from "../../../shared/index.js";
import { RangeSliderModel } from "../models/range_slider_model.js";

import type { BoundingRect } from "@voloux/ui/core";
import type { HapticEvent } from "@voloux/ui/motion";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { RangeBarPointerEvent } from "../types/range_bar_pointer_event.js";
import type { RangeKeyEvent } from "../types/range_key_event.js";
import type { RangePanSession } from "../types/range_pan_session.js";
import type { RangePointerEvent } from "../types/range_pointer_event.js";
import type { RangeSliderState } from "../types/range_slider_state.js";
import type { RangeSliderSyncOptions } from "../types/range_slider_sync_options.js";

export class RangeSliderController extends BaseController<RangeSliderState, RangeSliderModel> {
  #onChange: ((value: readonly [number, number]) => void) | undefined;
  #panSession: RangePanSession | null = null;
  #pressedThumb: 0 | 1 = 0;

  constructor(
    modelOrOptions?:
      | RangeSliderModel
      | {
          readonly min?: number | undefined;
          readonly max?: number | undefined;
          readonly step?: number | undefined;
          readonly minGap?: number | undefined;
          readonly initialValue?: readonly [number, number] | undefined;
          readonly controlled?: boolean | undefined;
          readonly disabled?: boolean | undefined;
        },
  ) {
    super(
      modelOrOptions instanceof RangeSliderModel
        ? modelOrOptions
        : new RangeSliderModel(modelOrOptions ?? {}),
    );
  }

  syncOptions(options: RangeSliderSyncOptions): void {
    this.#onChange = options.onChange;
    this.model.syncExternal(options);
  }

  commitThumb(
    thumbIndex: 0 | 1,
    rawNext: number,
    onTactile?: (event: HapticEvent) => void,
  ): readonly [number, number] | null {
    const state = this.model.getState();
    if (state.disabled) {
      return null;
    }
    const range = new RangeController(this.model.createRangeModel());
    const updated = range.setThumbValue(thumbIndex, rawNext);
    const nextLow = updated[0];
    const nextHigh = updated.length === 2 ? updated[1] : updated[0];
    const hitBoundary =
      nextLow <= state.min ||
      nextHigh >= state.max ||
      (state.minGap > 0 && nextHigh - nextLow <= state.minGap) ||
      rawNext < state.min ||
      rawNext > state.max ||
      (thumbIndex === 0 && rawNext > state.high - state.minGap) ||
      (thumbIndex === 1 && rawNext < state.low + state.minGap);
    if (nextLow === state.low && nextHigh === state.high) {
      if (hitBoundary) {
        onTactile?.("boundary");
      }
      return null;
    }
    const nextTuple: readonly [number, number] = [nextLow, nextHigh];
    this.model.commitTuple(nextTuple);
    onTactile?.(hitBoundary ? "boundary" : "selection");
    this.#onChange?.(nextTuple);
    return nextTuple;
  }

  resetThumb(
    thumbIndex: 0 | 1,
    defaultTarget: number,
    onTactile?: (event: HapticEvent) => void,
  ): void {
    const state = this.model.getState();
    if (state.disabled) {
      return;
    }
    const range = new RangeController(this.model.createRangeModel());
    const updated = range.setThumbValue(thumbIndex, defaultTarget);
    const nextTuple: readonly [number, number] = [
      updated[0],
      updated.length === 2 ? updated[1] : updated[0],
    ];
    this.model.commitTuple(nextTuple);
    onTactile?.("snap");
    if (nextTuple[0] !== state.low || nextTuple[1] !== state.high) {
      this.#onChange?.(nextTuple);
    }
  }

  handleRangeBarPointerDown(
    event: RangeBarPointerEvent,
    onTactile?: (event: HapticEvent) => void,
  ): void {
    const state = this.model.getState();
    if (
      state.disabled ||
      event.clientX === undefined ||
      DragOwnershipController.isSecondaryPress(event)
    ) {
      return;
    }
    event.stopPropagation();
    event.preventDefault?.();
    const pointerId = event.pointerId ?? 1;
    DomInteractionController.safeSetPointerCapture(event.currentTarget, pointerId);
    this.#panSession = {
      pointerId,
      startClientX: event.clientX,
      startLow: state.low,
      startHigh: state.high,
      trackWidth: Math.max(1, state.trackRect.width),
      lastLow: state.low,
      lastHigh: state.high,
      atBoundary: state.low <= state.min || state.high >= state.max,
    };
    this.model.setIsPanning(true);
    onTactile?.("dragStart");
  }

  handleRangeBarPointerMove(
    event: RangeBarPointerEvent,
    isRtl: boolean,
    onTactile?: (event: HapticEvent) => void,
  ): void {
    const state = this.model.getState();
    const session = this.#panSession;
    if (
      session === null ||
      session.pointerId !== (event.pointerId ?? 1) ||
      state.disabled ||
      event.clientX === undefined
    ) {
      return;
    }
    event.stopPropagation();
    const deltaPx = (event.clientX - session.startClientX) * (isRtl ? -1 : 1);
    const rawValueDelta = (deltaPx / session.trackWidth) * (state.max - state.min);
    const snappedDelta = Math.round(rawValueDelta / state.step) * state.step;
    const span = session.startHigh - session.startLow;
    const candidateLow = session.startLow + snappedDelta;
    const clampedLow = Math.max(state.min, Math.min(state.max - span, candidateLow));
    const nextLow = Number(clampedLow.toFixed(10));
    const nextHigh = Number((nextLow + span).toFixed(10));
    const hitBoundary = nextLow <= state.min || nextHigh >= state.max;

    if (hitBoundary && !session.atBoundary) {
      session.atBoundary = true;
      onTactile?.("boundary");
    } else if (!hitBoundary) {
      session.atBoundary = false;
    }

    if (nextLow !== session.lastLow || nextHigh !== session.lastHigh) {
      session.lastLow = nextLow;
      session.lastHigh = nextHigh;
      const nextTuple: readonly [number, number] = [nextLow, nextHigh];
      this.model.commitTuple(nextTuple);
      if (!hitBoundary) {
        onTactile?.("selection");
      }
      this.#onChange?.(nextTuple);
    }
  }

  handleRangeBarPointerEnd(event: RangeBarPointerEvent): void {
    const session = this.#panSession;
    if (session === null || session.pointerId !== (event.pointerId ?? 1)) {
      return;
    }
    event.stopPropagation();
    DomInteractionController.safeReleasePointerCapture(event.currentTarget, session.pointerId);
    this.#panSession = null;
    this.model.setIsPanning(false);
  }

  handleThumbKeyDown(
    thumbIndex: 0 | 1,
    event: RangeKeyEvent,
    isRtl: boolean,
    onTactile?: (event: HapticEvent) => void,
  ): void {
    const state = this.model.getState();
    if (state.disabled || isBrowserShortcut(event)) {
      return;
    }
    const current = thumbIndex === 0 ? state.low : state.high;
    const pageStep = state.step * 10;
    const horizontalDelta = isRtl ? -state.step : state.step;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      this.commitThumb(thumbIndex, current + horizontalDelta, onTactile);
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      this.commitThumb(thumbIndex, current - horizontalDelta, onTactile);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      this.commitThumb(thumbIndex, current + state.step, onTactile);
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      this.commitThumb(thumbIndex, current - state.step, onTactile);
      return;
    }
    if (event.key === "PageUp") {
      event.preventDefault();
      this.commitThumb(thumbIndex, current + pageStep, onTactile);
      return;
    }
    if (event.key === "PageDown") {
      event.preventDefault();
      this.commitThumb(thumbIndex, current - pageStep, onTactile);
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      this.commitThumb(thumbIndex, state.min, onTactile);
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      this.commitThumb(thumbIndex, state.max, onTactile);
    }
  }

  handleTrackPointerDown(
    event: RangePointerEvent,
    isRtl: boolean,
    onTactile?: (event: HapticEvent) => void,
  ): void {
    const state = this.model.getState();
    if (state.disabled || DragOwnershipController.isSecondaryPress(event)) {
      return;
    }
    DomInteractionController.safeSetPointerCapture(event.currentTarget, event.pointerId);
    const targetValue = this.#valueFromPointerEvent(event, isRtl);
    const distLow = Math.abs(targetValue - state.low);
    const distHigh = Math.abs(targetValue - state.high);
    let nearest: 0 | 1 = distLow <= distHigh ? 0 : 1;
    if (distLow === distHigh && targetValue > state.high) {
      nearest = 1;
    }
    this.#pressedThumb = nearest;
    this.model.setActiveThumb(nearest);
    this.commitThumb(nearest, targetValue, onTactile);
  }

  /** A thumb goes to the place of a press. The focus follows it, and with it the arrow keys. */
  handleTrackMouseDown(
    event: { readonly preventDefault: () => void },
    thumbNodes: readonly [unknown, unknown],
  ): void {
    if (this.model.getState().disabled || DragOwnershipController.isSecondaryPress(event)) {
      return;
    }
    event.preventDefault();
    DomInteractionController.focusDomElement(thumbNodes[this.#pressedThumb], {
      preventScroll: true,
    });
  }

  handleTrackPointerMove(
    event: RangePointerEvent,
    isRtl: boolean,
    onTactile?: (event: HapticEvent) => void,
  ): void {
    const state = this.model.getState();
    if (state.activeThumb === null || state.disabled) {
      return;
    }
    this.commitThumb(state.activeThumb, this.#valueFromPointerEvent(event, isRtl), onTactile);
  }

  handleTrackPointerUp(event: RangePointerEvent): void {
    DomInteractionController.safeReleasePointerCapture(event.currentTarget, event.pointerId);
    this.model.setActiveThumb(null);
  }

  handleMeasure(rect: BoundingRect): void {
    this.model.setTrackRect(rect);
  }

  handleThumbFocus(thumb: 0 | 1, focusVisible: boolean): void {
    this.model.setFocusedThumb(focusVisible ? thumb : null);
  }

  handleThumbBlur(): void {
    this.model.setFocusedThumb(null);
  }

  handleThumbHoverIn(thumb: 0 | 1): void {
    this.model.setHoveredThumb(thumb);
  }

  handleThumbHoverOut(thumb: 0 | 1): void {
    this.model.clearHoveredThumb(thumb);
  }

  deriveThumbSurfaceState(thumb: 0 | 1): SurfaceInteractionState {
    return this.model.deriveThumbSurfaceState(thumb);
  }

  #valueFromPointerEvent(event: RangePointerEvent, isRtl: boolean): number {
    const state = this.model.getState();
    const liveRect = event.currentTarget?.getBoundingClientRect?.();
    const left = liveRect !== undefined && liveRect.width > 0 ? liveRect.left : state.trackRect.x;
    const width =
      liveRect !== undefined && liveRect.width > 0 ? liveRect.width : state.trackRect.width;
    if (width <= 0) {
      return state.min;
    }
    const rawRatio = Math.max(0, Math.min(1, (event.clientX - left) / width));
    const ratio = isRtl ? 1 - rawRatio : rawRatio;
    return state.min + ratio * (state.max - state.min);
  }

  protected override onUnmount(): void {
    this.#panSession = null;
  }
}
