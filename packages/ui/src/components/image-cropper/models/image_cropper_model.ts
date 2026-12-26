import { BaseModel, GesturePhysicsController } from "@voloux/ui/core";

import { imageCropperDefaults } from "../constants/image_cropper_defaults.js";
import { clampCropZoom } from "../utils/clamp_crop_zoom.js";

import type { ImageCropCorner } from "../types/image_crop_corner.js";
import type { ImageCropInsets } from "../types/image_crop_insets.js";
import type { ImageCropStageSize } from "../types/image_crop_stage_size.js";
import type { ImageCropValue } from "../types/image_crop_value.js";
import type { ImageCropperOptions } from "../types/image_cropper_options.js";
import type { ImageCropperState } from "../types/image_cropper_state.js";

export class ImageCropperModel extends BaseModel<ImageCropperState> {
  #controlledZoom: number | undefined;
  #controlledRotation: number | undefined;
  #controlledStraighten: number | undefined;
  #uncontrolledZoom: number;
  #uncontrolledRotation: number;
  #uncontrolledStraighten: number;
  #resizeSnapPx: number;
  #liveZoom: number;
  #liveOffsetX = 0;
  #liveOffsetY = 0;
  #liveCropInsets: ImageCropInsets;

  constructor(options?: ImageCropperOptions) {
    const resolved: ImageCropperOptions = options ?? {
      aspectRatio: 1,
      circularMask: false,
      minZoom: imageCropperDefaults.minZoom,
      maxZoom: imageCropperDefaults.maxZoom,
      resizeSnapPx: 0,
      reducedMotion: false,
    };
    const defaultInsets: ImageCropInsets = {
      top: imageCropperDefaults.cropInset,
      right: imageCropperDefaults.cropInset,
      bottom: imageCropperDefaults.cropInset,
      left: imageCropperDefaults.cropInset,
    };
    const initialZoom = clampCropZoom(resolved.zoom ?? 1, resolved.minZoom, resolved.maxZoom);
    const initialRotation = resolved.rotation ?? 0;
    const initialStraighten = resolved.straightenAngle ?? 0;

    super(
      ImageCropperModel.#deriveState({
        activeZoom: initialZoom,
        activeRotation: initialRotation,
        activeStraighten: initialStraighten,
        offsetX: 0,
        offsetY: 0,
        cropInsets: defaultInsets,
        measuredStage: null,
        aspectRatio: resolved.aspectRatio,
        minZoom: resolved.minZoom,
        maxZoom: resolved.maxZoom,
        circularMask: resolved.circularMask,
        viewportFocused: false,
        isResizingFrame: false,
        isManipulating: false,
        hoveredControl: null,
        focusedControl: null,
        reducedMotion: resolved.reducedMotion,
      }),
    );

    this.#controlledZoom = resolved.zoom;
    this.#controlledRotation = resolved.rotation;
    this.#controlledStraighten = resolved.straightenAngle;
    this.#uncontrolledZoom = initialZoom;
    this.#uncontrolledRotation = initialRotation;
    this.#uncontrolledStraighten = initialStraighten;
    this.#resizeSnapPx = resolved.resizeSnapPx;
    this.#liveZoom = initialZoom;
    this.#liveCropInsets = defaultInsets;
  }

  static #deriveState(input: {
    readonly activeZoom: number;
    readonly activeRotation: number;
    readonly activeStraighten: number;
    readonly offsetX: number;
    readonly offsetY: number;
    readonly cropInsets: ImageCropInsets;
    readonly measuredStage: ImageCropStageSize | null;
    readonly aspectRatio: number;
    readonly minZoom: number;
    readonly maxZoom: number;
    readonly circularMask: boolean;
    readonly viewportFocused: boolean;
    readonly isResizingFrame: boolean;
    readonly isManipulating: boolean;
    readonly hoveredControl: string | null;
    readonly focusedControl: string | null;
    readonly reducedMotion: boolean;
  }): ImageCropperState {
    const safeAspectRatio = Math.max(
      0.25,
      Number.isFinite(input.aspectRatio) ? input.aspectRatio : 1,
    );
    const stageWidth = input.measuredStage?.width ?? imageCropperDefaults.fallbackStageWidth;
    const stageHeight =
      input.measuredStage?.height ??
      Math.max(120, Math.round(imageCropperDefaults.fallbackStageWidth / safeAspectRatio));
    const cropWidthPx = Math.max(
      imageCropperDefaults.minCropDim,
      stageWidth - input.cropInsets.left - input.cropInsets.right,
    );
    const cropHeightPx = Math.max(
      Math.round(imageCropperDefaults.minCropDim / safeAspectRatio),
      stageHeight - input.cropInsets.top - input.cropInsets.bottom,
    );

    return {
      activeZoom: input.activeZoom,
      activeRotation: input.activeRotation,
      activeStraighten: input.activeStraighten,
      offsetX: input.offsetX,
      offsetY: input.offsetY,
      cropInsets: input.cropInsets,
      measuredStage: input.measuredStage,
      stageWidth,
      stageHeight,
      safeAspectRatio,
      cropWidthPx,
      cropHeightPx,
      totalAngle: input.activeRotation + input.activeStraighten,
      minZoom: input.minZoom,
      maxZoom: input.maxZoom,
      circularMask: input.circularMask,
      viewportFocused: input.viewportFocused,
      isResizingFrame: input.isResizingFrame,
      isManipulating: input.isManipulating,
      hoveredControl: input.hoveredControl,
      focusedControl: input.focusedControl,
      reducedMotion: input.reducedMotion,
    };
  }

  getResizeSnapPx(): number {
    return this.#resizeSnapPx;
  }

  getLiveCropInsets(): ImageCropInsets {
    return this.#liveCropInsets;
  }

  getLiveTransform(): {
    readonly zoom: number;
    readonly offsetX: number;
    readonly offsetY: number;
  } {
    return { zoom: this.#liveZoom, offsetX: this.#liveOffsetX, offsetY: this.#liveOffsetY };
  }

  syncOptions(options: ImageCropperOptions): void {
    this.#controlledZoom = options.zoom;
    this.#controlledRotation = options.rotation;
    this.#controlledStraighten = options.straightenAngle;
    this.#resizeSnapPx = options.resizeSnapPx;

    const activeZoom =
      options.zoom !== undefined
        ? clampCropZoom(options.zoom, options.minZoom, options.maxZoom)
        : this.#uncontrolledZoom;
    const activeRotation = options.rotation ?? this.#uncontrolledRotation;
    const activeStraighten = options.straightenAngle ?? this.#uncontrolledStraighten;
    this.#liveZoom = activeZoom;

    this.syncStateSilent((prev) => {
      const next = ImageCropperModel.#deriveState({
        activeZoom,
        activeRotation,
        activeStraighten,
        offsetX: prev.offsetX,
        offsetY: prev.offsetY,
        cropInsets: prev.cropInsets,
        measuredStage: prev.measuredStage,
        aspectRatio: options.aspectRatio,
        minZoom: options.minZoom,
        maxZoom: options.maxZoom,
        circularMask: options.circularMask,
        viewportFocused: prev.viewportFocused,
        isResizingFrame: prev.isResizingFrame,
        isManipulating: prev.isManipulating,
        hoveredControl: prev.hoveredControl,
        focusedControl: prev.focusedControl,
        reducedMotion: options.reducedMotion,
      });

      if (
        prev.activeZoom === next.activeZoom &&
        prev.activeRotation === next.activeRotation &&
        prev.activeStraighten === next.activeStraighten &&
        prev.safeAspectRatio === next.safeAspectRatio &&
        prev.stageWidth === next.stageWidth &&
        prev.stageHeight === next.stageHeight &&
        prev.minZoom === next.minZoom &&
        prev.maxZoom === next.maxZoom &&
        prev.circularMask === next.circularMask &&
        prev.reducedMotion === next.reducedMotion
      ) {
        return prev;
      }
      return next;
    });
  }

  clampOffsets(
    rawX: number,
    rawY: number,
    zoomLevel: number,
  ): { readonly x: number; readonly y: number } {
    const state = this.getState();
    const maxX = Math.max(0, Math.round(((zoomLevel - 1) * state.stageWidth) / 2));
    const maxY = Math.max(0, Math.round(((zoomLevel - 1) * state.stageHeight) / 2));
    return {
      x: Math.max(-maxX, Math.min(maxX, Math.round(rawX))),
      y: Math.max(-maxY, Math.min(maxY, Math.round(rawY))),
    };
  }

  /** The crop as it is shown at present. */
  getCropValue(): ImageCropValue {
    const state = this.getState();
    return this.buildCropValue(
      {
        zoom: state.activeZoom,
        rotation: state.activeRotation,
        straightenAngle: state.activeStraighten,
        offsetX: state.offsetX,
        offsetY: state.offsetY,
      },
      state.cropInsets,
    );
  }

  buildCropValue(base: Omit<ImageCropValue, "frame">, insets?: ImageCropInsets): ImageCropValue {
    const state = this.getState();
    const frameInsets = insets ?? this.#liveCropInsets;
    const wDenom = Math.max(1, state.stageWidth);
    const hDenom = Math.max(1, state.stageHeight);
    return {
      ...base,
      frame: {
        x: Math.round((frameInsets.left / wDenom) * 10_000) / 10_000,
        y: Math.round((frameInsets.top / hDenom) * 10_000) / 10_000,
        width:
          Math.round(
            ((state.stageWidth - frameInsets.left - frameInsets.right) / wDenom) * 10_000,
          ) / 10_000,
        height:
          Math.round(
            ((state.stageHeight - frameInsets.top - frameInsets.bottom) / hDenom) * 10_000,
          ) / 10_000,
      },
    };
  }

  applyStageMeasure(nextSize: ImageCropStageSize): void {
    const prevStage = this.getState().measuredStage;
    if (
      prevStage !== null &&
      prevStage.width === nextSize.width &&
      prevStage.height === nextSize.height
    ) {
      return;
    }
    let nextInsets = this.#liveCropInsets;
    if (prevStage !== null) {
      const scaleX = nextSize.width / prevStage.width;
      const scaleY = nextSize.height / prevStage.height;
      nextInsets = {
        top: Math.round(
          imageCropperDefaults.cropInset +
            (nextInsets.top - imageCropperDefaults.cropInset) * scaleY,
        ),
        right: Math.round(
          imageCropperDefaults.cropInset +
            (nextInsets.right - imageCropperDefaults.cropInset) * scaleX,
        ),
        bottom: Math.round(
          imageCropperDefaults.cropInset +
            (nextInsets.bottom - imageCropperDefaults.cropInset) * scaleY,
        ),
        left: Math.round(
          imageCropperDefaults.cropInset +
            (nextInsets.left - imageCropperDefaults.cropInset) * scaleX,
        ),
      };
      this.#liveCropInsets = nextInsets;
    }
    this.#commit({ measuredStage: nextSize, cropInsets: nextInsets });
  }

  applyZoom(rawZoom: number): ImageCropValue {
    const state = this.getState();
    const nextZoom = clampCropZoom(rawZoom, state.minZoom, state.maxZoom);
    if (this.#controlledZoom === undefined) {
      this.#uncontrolledZoom = nextZoom;
    }
    const clamped = this.clampOffsets(this.#liveOffsetX, this.#liveOffsetY, nextZoom);
    this.#liveZoom = nextZoom;
    this.#liveOffsetX = clamped.x;
    this.#liveOffsetY = clamped.y;
    const effectiveZoom = this.#controlledZoom ?? nextZoom;
    this.#commit({ activeZoom: effectiveZoom, offsetX: clamped.x, offsetY: clamped.y });
    return this.buildCropValue({
      zoom: nextZoom,
      rotation: state.activeRotation,
      straightenAngle: state.activeStraighten,
      offsetX: clamped.x,
      offsetY: clamped.y,
    });
  }

  applyPan(nextX: number, nextY: number): ImageCropValue {
    const state = this.getState();
    const liveZoom = this.#liveZoom;
    const clamped = this.clampOffsets(nextX, nextY, liveZoom);
    this.#liveOffsetX = clamped.x;
    this.#liveOffsetY = clamped.y;
    this.#commit({ offsetX: clamped.x, offsetY: clamped.y });
    return this.buildCropValue({
      zoom: liveZoom,
      rotation: state.activeRotation,
      straightenAngle: state.activeStraighten,
      offsetX: clamped.x,
      offsetY: clamped.y,
    });
  }

  applyRotate90(): ImageCropValue {
    const state = this.getState();
    const nextRotation = (state.activeRotation + 90) % 360;
    if (this.#controlledRotation === undefined) {
      this.#uncontrolledRotation = nextRotation;
    }
    this.#commit({ activeRotation: this.#controlledRotation ?? nextRotation });
    return this.buildCropValue({
      zoom: state.activeZoom,
      rotation: nextRotation,
      straightenAngle: state.activeStraighten,
      offsetX: state.offsetX,
      offsetY: state.offsetY,
    });
  }

  applyStraightenDelta(delta: number): {
    readonly crop: ImageCropValue;
    readonly nextStraighten: number;
  } {
    const state = this.getState();
    const nextStraighten = Math.max(
      imageCropperDefaults.minStraighten,
      Math.min(imageCropperDefaults.maxStraighten, state.activeStraighten + delta),
    );
    if (this.#controlledStraighten === undefined) {
      this.#uncontrolledStraighten = nextStraighten;
    }
    this.#commit({ activeStraighten: this.#controlledStraighten ?? nextStraighten });
    return {
      nextStraighten,
      crop: this.buildCropValue({
        zoom: state.activeZoom,
        rotation: state.activeRotation,
        straightenAngle: nextStraighten,
        offsetX: state.offsetX,
        offsetY: state.offsetY,
      }),
    };
  }

  applyDoubleTapToggle(): ImageCropValue {
    const state = this.getState();
    const shouldReset = state.activeZoom > state.minZoom + 0.01;
    const nextZoom = shouldReset
      ? state.minZoom
      : clampCropZoom(Math.min(state.maxZoom, 2), state.minZoom, state.maxZoom);
    if (this.#controlledZoom === undefined) {
      this.#uncontrolledZoom = nextZoom;
    }
    const clamped = this.clampOffsets(
      shouldReset ? 0 : state.offsetX,
      shouldReset ? 0 : state.offsetY,
      nextZoom,
    );
    this.#liveZoom = nextZoom;
    this.#liveOffsetX = clamped.x;
    this.#liveOffsetY = clamped.y;
    this.#commit({
      activeZoom: this.#controlledZoom ?? nextZoom,
      offsetX: clamped.x,
      offsetY: clamped.y,
    });
    return this.buildCropValue({
      zoom: nextZoom,
      rotation: state.activeRotation,
      straightenAngle: state.activeStraighten,
      offsetX: clamped.x,
      offsetY: clamped.y,
    });
  }

  applyReset(): ImageCropValue {
    const state = this.getState();
    const resetZoom = clampCropZoom(1, state.minZoom, state.maxZoom);
    const defaultInsets: ImageCropInsets = {
      top: imageCropperDefaults.cropInset,
      right: imageCropperDefaults.cropInset,
      bottom: imageCropperDefaults.cropInset,
      left: imageCropperDefaults.cropInset,
    };
    if (this.#controlledZoom === undefined) {
      this.#uncontrolledZoom = resetZoom;
    }
    if (this.#controlledRotation === undefined) {
      this.#uncontrolledRotation = 0;
    }
    if (this.#controlledStraighten === undefined) {
      this.#uncontrolledStraighten = 0;
    }
    this.#liveZoom = resetZoom;
    this.#liveOffsetX = 0;
    this.#liveOffsetY = 0;
    this.#liveCropInsets = defaultInsets;
    this.#commit({
      activeZoom: this.#controlledZoom ?? resetZoom,
      activeRotation: this.#controlledRotation ?? 0,
      activeStraighten: this.#controlledStraighten ?? 0,
      offsetX: 0,
      offsetY: 0,
      cropInsets: defaultInsets,
      isManipulating: false,
    });
    return this.buildCropValue(
      { zoom: resetZoom, rotation: 0, straightenAngle: 0, offsetX: 0, offsetY: 0 },
      defaultInsets,
    );
  }

  computeResizedFrame(
    corner: ImageCropCorner,
    startInsets: ImageCropInsets,
    widthDelta: number,
  ): { readonly insets: ImageCropInsets; readonly hitBoundary: boolean } {
    const state = this.getState();
    const anchoredRight = corner === "nw" || corner === "sw";
    const anchoredBottom = corner === "nw" || corner === "ne";
    const startW = Math.max(
      imageCropperDefaults.minCropDim,
      state.stageWidth - startInsets.left - startInsets.right,
    );
    const maxAvailableW = anchoredRight
      ? state.stageWidth - startInsets.right - imageCropperDefaults.cropInset
      : state.stageWidth - startInsets.left - imageCropperDefaults.cropInset;
    const maxAvailableH = anchoredBottom
      ? state.stageHeight - startInsets.bottom - imageCropperDefaults.cropInset
      : state.stageHeight - startInsets.top - imageCropperDefaults.cropInset;
    const maxW = Math.max(
      imageCropperDefaults.minCropDim,
      Math.min(maxAvailableW, maxAvailableH * state.safeAspectRatio),
    );

    const snapped = GesturePhysicsController.snapToGrid({
      value: startW + widthDelta,
      snapToGridPx: this.#resizeSnapPx,
    });
    const rawW = snapped.value;
    const clampedW = Math.max(imageCropperDefaults.minCropDim, Math.min(maxW, Math.round(rawW)));
    const clampedH = Math.max(
      Math.round(imageCropperDefaults.minCropDim / state.safeAspectRatio),
      Math.round(clampedW / state.safeAspectRatio),
    );

    return {
      insets: {
        left: anchoredRight
          ? Math.max(
              imageCropperDefaults.cropInset,
              state.stageWidth - startInsets.right - clampedW,
            )
          : startInsets.left,
        right: anchoredRight
          ? startInsets.right
          : Math.max(
              imageCropperDefaults.cropInset,
              state.stageWidth - startInsets.left - clampedW,
            ),
        top: anchoredBottom
          ? Math.max(
              imageCropperDefaults.cropInset,
              state.stageHeight - startInsets.bottom - clampedH,
            )
          : startInsets.top,
        bottom: anchoredBottom
          ? startInsets.bottom
          : Math.max(
              imageCropperDefaults.cropInset,
              state.stageHeight - startInsets.top - clampedH,
            ),
      },
      hitBoundary: rawW <= imageCropperDefaults.minCropDim || rawW >= maxW,
    };
  }

  setCropInsets(insets: ImageCropInsets): void {
    this.#liveCropInsets = insets;
    this.#commit({ cropInsets: insets });
  }

  setViewportFocused(viewportFocused: boolean): void {
    if (this.getState().viewportFocused === viewportFocused) {
      return;
    }
    this.#commit({ viewportFocused });
  }

  setIsResizingFrame(isResizingFrame: boolean): void {
    if (this.getState().isResizingFrame === isResizingFrame) {
      return;
    }
    this.#commit({ isResizingFrame });
  }

  setIsManipulating(isManipulating: boolean): void {
    if (this.getState().isManipulating === isManipulating) {
      return;
    }
    this.#commit({ isManipulating });
  }

  setHoveredControl(hoveredControl: string | null): void {
    if (this.getState().hoveredControl === hoveredControl) {
      return;
    }
    this.#commit({ hoveredControl });
  }

  setFocusedControl(focusedControl: string | null): void {
    if (this.getState().focusedControl === focusedControl) {
      return;
    }
    this.#commit({ focusedControl });
  }

  #commit(patch: Partial<ImageCropperState>): void {
    this.updateState((prev) =>
      ImageCropperModel.#deriveState({
        activeZoom: patch.activeZoom ?? prev.activeZoom,
        activeRotation: patch.activeRotation ?? prev.activeRotation,
        activeStraighten: patch.activeStraighten ?? prev.activeStraighten,
        offsetX: patch.offsetX ?? prev.offsetX,
        offsetY: patch.offsetY ?? prev.offsetY,
        cropInsets: patch.cropInsets ?? prev.cropInsets,
        measuredStage: patch.measuredStage !== undefined ? patch.measuredStage : prev.measuredStage,
        aspectRatio: prev.safeAspectRatio,
        minZoom: patch.minZoom ?? prev.minZoom,
        maxZoom: patch.maxZoom ?? prev.maxZoom,
        circularMask: patch.circularMask ?? prev.circularMask,
        viewportFocused: patch.viewportFocused ?? prev.viewportFocused,
        isResizingFrame: patch.isResizingFrame ?? prev.isResizingFrame,
        isManipulating: patch.isManipulating ?? prev.isManipulating,
        hoveredControl:
          patch.hoveredControl !== undefined ? patch.hoveredControl : prev.hoveredControl,
        focusedControl:
          patch.focusedControl !== undefined ? patch.focusedControl : prev.focusedControl,
        reducedMotion: patch.reducedMotion ?? prev.reducedMotion,
      }),
    );
  }
}
