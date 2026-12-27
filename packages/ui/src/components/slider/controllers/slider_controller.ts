import { BaseController, RangeController, isBrowserShortcut } from "@voloux/ui/core";
import { DragOwnershipController } from "@voloux/ui/primitives";

import { DomInteractionController } from "../../../shared/index.js";
import { SliderModel } from "../models/slider_model.js";

import type { BoundingRect } from "@voloux/ui/core";
import type { HapticEvent } from "@voloux/ui/motion";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { SliderKeyEvent } from "../types/slider_key_event.js";
import type { SliderPointerEvent } from "../types/slider_pointer_event.js";
import type { SliderState } from "../types/slider_state.js";
import type { SliderSyncOptions } from "../types/slider_sync_options.js";

export class SliderController extends BaseController<SliderState, SliderModel> {
  #onChange: ((value: number) => void) | undefined;

  constructor(
    modelOrOptions?:
      | SliderModel
      | {
          readonly min?: number | undefined;
          readonly max?: number | undefined;
          readonly step?: number | undefined;
          readonly initialValue?: number | undefined;
          readonly controlled?: boolean | undefined;
          readonly disabled?: boolean | undefined;
        },
  ) {
    super(
      modelOrOptions instanceof SliderModel
        ? modelOrOptions
        : new SliderModel(modelOrOptions ?? {}),
    );
  }

  syncOptions(options: SliderSyncOptions): void {
    this.#onChange = options.onChange;
    this.model.syncExternal(options);
  }

  commitValue(nextRaw: number, onTactile?: (event: HapticEvent) => void): number | null {
    const state = this.model.getState();
    if (state.disabled) {
      return null;
    }
    const range = new RangeController(this.model.createRangeModel());
    const updated = range.setThumbValue(0, nextRaw)[0];
    const hitBoundary =
      updated <= state.min || updated >= state.max || nextRaw < state.min || nextRaw > state.max;
    if (updated === state.value) {
      if (hitBoundary) {
        onTactile?.("boundary");
      }
      return null;
    }
    this.model.commitSnappedValue(updated);
    onTactile?.(hitBoundary ? "boundary" : "selection");
    this.#onChange?.(updated);
    return updated;
  }

  resetToValue(targetValue: number, onTactile?: (event: HapticEvent) => void): void {
    const state = this.model.getState();
    if (state.disabled) {
      return;
    }
    const range = new RangeController(this.model.createRangeModel());
    const snappedReset = range.setThumbValue(0, targetValue)[0];
    this.model.commitSnappedValue(snappedReset);
    onTactile?.("snap");
    if (snappedReset !== state.value) {
      this.#onChange?.(snappedReset);
    }
  }

  handleKeyDown(
    event: SliderKeyEvent,
    isRtl: boolean,
    onTactile?: (event: HapticEvent) => void,
  ): void {
    const state = this.model.getState();
    if (state.disabled || isBrowserShortcut(event)) {
      return;
    }
    const pageStep = state.step * 10;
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
    if (event.key === "PageUp") {
      event.preventDefault();
      this.commitValue(state.value + pageStep, onTactile);
      return;
    }
    if (event.key === "PageDown") {
      event.preventDefault();
      this.commitValue(state.value - pageStep, onTactile);
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      this.commitValue(state.min, onTactile);
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      this.commitValue(state.max, onTactile);
    }
  }

  handleTrackPointerDown(
    event: SliderPointerEvent,
    isRtl: boolean,
    onTactile?: (event: HapticEvent) => void,
  ): void {
    if (this.model.getState().disabled || DragOwnershipController.isSecondaryPress(event)) {
      return;
    }
    DomInteractionController.safeSetPointerCapture(event.currentTarget, event.pointerId);
    this.model.setDragging(true);
    this.#updateFromPointerEvent(event, isRtl, onTactile);
  }

  /** The thumb goes to the place of a press. The focus follows it, and with it the arrow keys. */
  handleTrackMouseDown(event: { readonly preventDefault: () => void }, thumbNode: unknown): void {
    if (this.model.getState().disabled || DragOwnershipController.isSecondaryPress(event)) {
      return;
    }
    event.preventDefault();
    DomInteractionController.focusDomElement(thumbNode, { preventScroll: true });
  }

  handleTrackPointerMove(
    event: SliderPointerEvent,
    isRtl: boolean,
    onTactile?: (event: HapticEvent) => void,
  ): void {
    const state = this.model.getState();
    if (!state.dragging || state.disabled) {
      return;
    }
    this.#updateFromPointerEvent(event, isRtl, onTactile);
  }

  handleTrackPointerUp(event: SliderPointerEvent): void {
    DomInteractionController.safeReleasePointerCapture(event.currentTarget, event.pointerId);
    this.model.setDragging(false);
  }

  handleMeasure(rect: BoundingRect): void {
    this.model.setTrackRect(rect);
  }

  handleFocus(focusVisible: boolean): void {
    this.model.setFocused(focusVisible);
  }

  handleBlur(): void {
    this.model.setFocused(false);
  }

  handleThumbHoverIn(): void {
    this.model.setThumbHovered(true);
  }

  handleThumbHoverOut(): void {
    this.model.setThumbHovered(false);
  }

  deriveThumbSurfaceState(): SurfaceInteractionState {
    return this.model.deriveThumbSurfaceState();
  }

  #updateFromPointerEvent(
    event: SliderPointerEvent,
    isRtl: boolean,
    onTactile?: (event: HapticEvent) => void,
  ): void {
    const state = this.model.getState();
    const liveRect = event.currentTarget?.getBoundingClientRect?.();
    const left = liveRect !== undefined && liveRect.width > 0 ? liveRect.left : state.trackRect.x;
    const width =
      liveRect !== undefined && liveRect.width > 0 ? liveRect.width : state.trackRect.width;
    if (width <= 0) {
      return;
    }
    const rawRatio = Math.max(0, Math.min(1, (event.clientX - left) / width));
    const ratio = isRtl ? 1 - rawRatio : rawRatio;
    this.commitValue(state.min + ratio * (state.max - state.min), onTactile);
  }
}
