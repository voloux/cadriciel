import { BaseController, isBrowserShortcut } from "@voloux/ui/core";
import { DragOwnershipController } from "@voloux/ui/primitives";

import { DomInteractionController } from "../../../shared/index.js";
import { imageCropperDefaults } from "../constants/image_cropper_defaults.js";
import { ImageCropperModel } from "../models/image_cropper_model.js";
import { isSameCrop } from "../utils/is_same_crop.js";

import type { BoundingRect } from "@voloux/ui/core";
import type { HapticEvent } from "@voloux/ui/motion";

import type { ImageCropCorner } from "../types/image_crop_corner.js";
import type { ImageCropCornerEvent } from "../types/image_crop_corner_event.js";
import type { ImageCropCornerSession } from "../types/image_crop_corner_session.js";
import type { ImageCropInsets } from "../types/image_crop_insets.js";
import type { ImageCropValue } from "../types/image_crop_value.js";
import type { ImageCropperKeyEvent } from "../types/image_cropper_key_event.js";
import type { ImageCropperOptions } from "../types/image_cropper_options.js";
import type { ImageCropperState } from "../types/image_cropper_state.js";

export class ImageCropperController extends BaseController<ImageCropperState, ImageCropperModel> {
  #cornerSession: ImageCropCornerSession | null = null;
  #manipulateTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(modelOrOptions?: ImageCropperModel | ImageCropperOptions) {
    super(
      modelOrOptions instanceof ImageCropperModel
        ? modelOrOptions
        : new ImageCropperModel(modelOrOptions),
    );
  }

  syncOptions(options: ImageCropperOptions): void {
    this.model.syncOptions(options);
  }

  handleStageMeasure(rect: BoundingRect): void {
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }
    this.model.applyStageMeasure({
      width: Math.round(rect.width),
      height: Math.round(rect.height),
    });
  }

  handlePictureLoad(size: { readonly width: number; readonly height: number } | null): void {
    if (size !== null) {
      this.model.applyPictureSize(size);
    }
  }

  /** Tells the app of a crop that a new prop or stage size has changed, and not the user. */
  reportAdjustedCrop(onCropChange?: (crop: ImageCropValue) => void): void {
    if (onCropChange === undefined) {
      return;
    }
    const crop = this.model.takeAdjustedCrop();
    if (crop !== null) {
      onCropChange(crop);
    }
  }

  flashManipulating(): void {
    this.model.setIsManipulating(true);
    if (this.#manipulateTimer !== null) {
      clearTimeout(this.#manipulateTimer);
    }
    this.#manipulateTimer = setTimeout(() => {
      this.#manipulateTimer = null;
      if (this.#cornerSession === null) {
        this.model.setIsManipulating(false);
      }
    }, 600);
  }

  applyZoom(rawZoom: number, onCropChange?: (crop: ImageCropValue) => void): void {
    this.flashManipulating();
    this.#change(() => this.model.applyZoom(rawZoom), onCropChange);
  }

  handleZoomDelta(
    delta: number,
    onCropChange?: (crop: ImageCropValue) => void,
    onHaptic?: (event: HapticEvent) => void,
  ): void {
    const state = this.getState();
    const target = state.activeZoom + delta;
    if (target <= state.minZoom || target >= state.maxZoom) {
      onHaptic?.("boundary");
    } else {
      onHaptic?.("selection");
    }
    this.applyZoom(target, onCropChange);
  }

  handleRotate90(
    onCropChange?: (crop: ImageCropValue) => void,
    onHaptic?: (event: HapticEvent) => void,
  ): void {
    onHaptic?.("snap");
    this.flashManipulating();
    this.#change(() => this.model.applyRotate90(), onCropChange);
  }

  handleStraightenDelta(
    delta: number,
    onCropChange?: (crop: ImageCropValue) => void,
    onHaptic?: (event: HapticEvent) => void,
  ): void {
    this.flashManipulating();
    const { straightenAngle: nextStraighten } = this.#change(
      () => this.model.applyStraightenDelta(delta).crop,
      onCropChange,
    );
    if (nextStraighten === 0) {
      onHaptic?.("snap");
    } else if (
      nextStraighten <= imageCropperDefaults.minStraighten ||
      nextStraighten >= imageCropperDefaults.maxStraighten
    ) {
      onHaptic?.("boundary");
    } else {
      onHaptic?.("selection");
    }
  }

  handleReset(
    onCropChange?: (crop: ImageCropValue) => void,
    onHaptic?: (event: HapticEvent) => void,
  ): void {
    if (this.#manipulateTimer !== null) {
      clearTimeout(this.#manipulateTimer);
      this.#manipulateTimer = null;
    }
    onHaptic?.("snap");
    this.#change(() => this.model.applyReset(), onCropChange);
  }

  /** The nearest place at which the picture still covers the stage. */
  limitPan(
    pan: { readonly x: number; readonly y: number },
    zoom: number,
  ): { readonly x: number; readonly y: number } {
    return this.model.clampOffsets(pan.x, pan.y, zoom);
  }

  handlePanChange(
    nextX: number,
    nextY: number,
    onCropChange?: (crop: ImageCropValue) => void,
  ): void {
    this.#change(() => this.model.applyPan(nextX, nextY), onCropChange);
  }

  handleDoubleTapViewport(
    onCropChange?: (crop: ImageCropValue) => void,
    anchor?: { readonly x: number; readonly y: number },
  ): void {
    this.flashManipulating();
    this.#change(() => this.model.applyDoubleTapToggle(anchor), onCropChange);
  }

  handleViewportKeyDown(
    event: ImageCropperKeyEvent,
    onCropChange?: (crop: ImageCropValue) => void,
    onHaptic?: (event: HapticEvent) => void,
  ): void {
    if (event.ctrlKey === true || event.metaKey === true || event.altKey === true) {
      return;
    }
    const state = this.getState();
    const step =
      event.shiftKey === true
        ? imageCropperDefaults.keyboardPanStep * 2
        : imageCropperDefaults.keyboardPanStep;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      onHaptic?.("selection");
      this.flashManipulating();
      this.handlePanChange(state.offsetX - step, state.offsetY, onCropChange);
      return;
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      onHaptic?.("selection");
      this.flashManipulating();
      this.handlePanChange(state.offsetX + step, state.offsetY, onCropChange);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      onHaptic?.("selection");
      this.flashManipulating();
      this.handlePanChange(state.offsetX, state.offsetY - step, onCropChange);
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      onHaptic?.("selection");
      this.flashManipulating();
      this.handlePanChange(state.offsetX, state.offsetY + step, onCropChange);
      return;
    }
    if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      this.handleZoomDelta(imageCropperDefaults.zoomStep, onCropChange, onHaptic);
      return;
    }
    if (event.key === "-" || event.key === "_") {
      event.preventDefault();
      this.handleZoomDelta(-imageCropperDefaults.zoomStep, onCropChange, onHaptic);
      return;
    }
    if (event.key === "0") {
      event.preventDefault();
      this.handleReset(onCropChange, onHaptic);
    }
  }

  handleCornerPointerDown(
    corner: ImageCropCorner,
    event: ImageCropCornerEvent,
    resizingEnabled: boolean,
    onHaptic?: (event: HapticEvent) => void,
  ): void {
    if (!resizingEnabled || DragOwnershipController.isSecondaryPress(event)) {
      return;
    }
    event.stopPropagation?.();
    DomInteractionController.safeSetPointerCapture(event.currentTarget, event.pointerId ?? 0);
    this.#cornerSession = {
      corner,
      pointerId: event.pointerId ?? 0,
      startX: event.clientX,
      startY: event.clientY,
      startInsets: this.getState().cropInsets,
      atBoundary: false,
    };
    this.model.setIsResizingFrame(true);
    this.model.setIsManipulating(true);
    onHaptic?.("dragStart");
  }

  handleCornerPointerMove(
    event: ImageCropCornerEvent,
    resizingEnabled: boolean,
    onHaptic?: (event: HapticEvent) => void,
  ): void {
    const session = this.#cornerSession;
    if (!resizingEnabled || session === null || session.pointerId !== (event.pointerId ?? 0)) {
      return;
    }
    event.stopPropagation?.();
    const dx = event.clientX - session.startX;
    const dy = event.clientY - session.startY;
    const { corner, startInsets } = session;
    const safeAspectRatio = this.getState().safeAspectRatio;

    const widthDelta = corner === "nw" || corner === "sw" ? -dx : dx;
    const heightDelta = corner === "nw" || corner === "ne" ? -dy : dy;
    const projectedDelta =
      Math.abs(widthDelta) >= Math.abs(heightDelta * safeAspectRatio)
        ? widthDelta
        : heightDelta * safeAspectRatio;

    const result = this.model.computeResizedFrame(corner, startInsets, projectedDelta);
    if (result.hitBoundary && !session.atBoundary) {
      session.atBoundary = true;
      onHaptic?.("boundary");
    } else if (!result.hitBoundary) {
      session.atBoundary = false;
    }
    this.model.setCropInsets(result.insets);
  }

  handleCornerPointerEnd(
    event: ImageCropCornerEvent,
    onCropChange?: (crop: ImageCropValue) => void,
  ): void {
    const session = this.#cornerSession;
    if (session === null || session.pointerId !== (event.pointerId ?? 0)) {
      return;
    }
    event.stopPropagation?.();
    DomInteractionController.safeReleasePointerCapture(event.currentTarget, event.pointerId ?? 0);
    this.#cornerSession = null;
    this.model.setIsResizingFrame(false);
    this.model.setIsManipulating(false);
    this.#emitFrameChange(session.startInsets, this.model.getLiveCropInsets(), onCropChange);
  }

  handleCornerDoubleClick(
    resizingEnabled: boolean,
    doubleClickReset: boolean,
    onCropChange?: (crop: ImageCropValue) => void,
    onHaptic?: (event: HapticEvent) => void,
  ): void {
    if (!resizingEnabled || !doubleClickReset) {
      return;
    }
    const defaultInsets: ImageCropInsets = {
      top: imageCropperDefaults.cropInset,
      right: imageCropperDefaults.cropInset,
      bottom: imageCropperDefaults.cropInset,
      left: imageCropperDefaults.cropInset,
    };
    const previousInsets = this.model.getLiveCropInsets();
    this.model.setCropInsets(defaultInsets);
    onHaptic?.("snap");
    this.#emitFrameChange(previousInsets, defaultInsets, onCropChange);
  }

  handleCornerKeyDown(
    corner: ImageCropCorner,
    event: ImageCropperKeyEvent,
    resizingEnabled: boolean,
    onCropChange?: (crop: ImageCropValue) => void,
    onHaptic?: (event: HapticEvent) => void,
  ): void {
    if (!resizingEnabled || isBrowserShortcut(event)) {
      return;
    }
    const growHorizontal = corner === "nw" || corner === "sw" ? "ArrowLeft" : "ArrowRight";
    const shrinkHorizontal = corner === "nw" || corner === "sw" ? "ArrowRight" : "ArrowLeft";
    const growVertical = corner === "nw" || corner === "ne" ? "ArrowUp" : "ArrowDown";
    const shrinkVertical = corner === "nw" || corner === "ne" ? "ArrowDown" : "ArrowUp";
    const grows = event.key === growHorizontal || event.key === growVertical;
    const shrinks = event.key === shrinkHorizontal || event.key === shrinkVertical;
    if (!grows && !shrinks) {
      return;
    }
    const direction = grows ? 1 : -1;
    event.preventDefault();
    event.stopPropagation?.();
    const snapPx = this.model.getResizeSnapPx();
    const baseStep = snapPx > 0 ? snapPx : imageCropperDefaults.keyboardResizeStep;
    const step = event.shiftKey === true ? baseStep * 3 : baseStep;
    const previousInsets = this.model.getLiveCropInsets();
    const result = this.model.computeResizedFrame(corner, previousInsets, direction * step);
    onHaptic?.(result.hitBoundary ? "boundary" : "selection");
    this.model.setCropInsets(result.insets);
    this.flashManipulating();
    this.#emitFrameChange(previousInsets, result.insets, onCropChange);
  }

  applyFrameWidthResize(nextWidthPx: number, onCropChange?: (crop: ImageCropValue) => void): void {
    const state = this.getState();
    const delta = nextWidthPx - state.cropWidthPx;
    const previousInsets = this.model.getLiveCropInsets();
    const result = this.model.computeResizedFrame("se", previousInsets, delta);
    this.model.setCropInsets(result.insets);
    this.#emitFrameChange(previousInsets, result.insets, onCropChange);
  }

  handleViewportFocus(event: unknown, showRing: boolean): void {
    if (
      event === undefined ||
      event === null ||
      (typeof event === "object" &&
        "target" in event &&
        "currentTarget" in event &&
        event.target === event.currentTarget)
    ) {
      this.model.setViewportFocused(showRing);
    }
  }

  setViewportFocused(focused: boolean): void {
    this.model.setViewportFocused(focused);
  }

  setHoveredControl(controlId: string | null): void {
    this.model.setHoveredControl(controlId);
  }

  setFocusedControl(controlId: string | null): void {
    this.model.setFocusedControl(controlId);
  }

  protected override onUnmount(): void {
    if (this.#manipulateTimer !== null) {
      clearTimeout(this.#manipulateTimer);
      this.#manipulateTimer = null;
    }
  }

  /** A zoom at its limit or a reset without anything to reset is not reported. */
  #change(
    apply: () => ImageCropValue,
    onCropChange: ((crop: ImageCropValue) => void) | undefined,
  ): ImageCropValue {
    const previous = this.model.getCropValue();
    const crop = apply();
    if (!isSameCrop(previous, crop)) {
      onCropChange?.(crop);
    }
    return crop;
  }

  #emitFrameChange(
    previous: ImageCropInsets,
    insets: ImageCropInsets,
    onCropChange?: (crop: ImageCropValue) => void,
  ): void {
    const isSame =
      previous.top === insets.top &&
      previous.right === insets.right &&
      previous.bottom === insets.bottom &&
      previous.left === insets.left;
    if (isSame || onCropChange === undefined) {
      return;
    }
    const state = this.getState();
    const live = this.model.getLiveTransform();
    onCropChange(
      this.model.buildCropValue(
        {
          zoom: live.zoom,
          rotation: state.activeRotation,
          straightenAngle: state.activeStraighten,
          offsetX: live.offsetX,
          offsetY: live.offsetY,
        },
        insets,
      ),
    );
  }
}
