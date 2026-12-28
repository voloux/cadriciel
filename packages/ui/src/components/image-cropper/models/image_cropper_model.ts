import { BaseModel, GesturePhysicsController } from "@voloux/ui/core";

import { imageCropperDefaults } from "../constants/image_cropper_defaults.js";
import { clampCropZoom } from "../utils/clamp_crop_zoom.js";
import { limitCropOffset } from "../utils/limit_crop_offset.js";
import { resolveCropCover } from "../utils/resolve_crop_cover.js";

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
  /** The zoom that was last asked for. A turned picture may need more to cover the stage. */
  #chosenZoom: number;
  /** Whether the picture covered the stage with it, and therefore has to after a turn as well. */
  #isCovering: boolean;
  #uncontrolledRotation: number;
  #uncontrolledStraighten: number;
  #minZoom: number;
  #maxZoom: number;
  #resizeSnapPx: number;
  #liveZoom: number;
  #liveOffsetX = 0;
  #liveOffsetY = 0;
  #liveCropInsets: ImageCropInsets;
  /** The crop that the app knows of, and whether it still has to pass back a part of it. */
  #toldCrop: Omit<ImageCropValue, "frame" | "stage">;
  #isAwaitingApp = false;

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
    const chosenZoom = clampCropZoom(resolved.zoom ?? 1, resolved.minZoom, resolved.maxZoom);
    const rotation = resolved.rotation ?? 0;
    const straightenAngle = resolved.straightenAngle ?? 0;

    super(
      ImageCropperModel.#deriveState({
        controlledZoom: resolved.zoom,
        chosenZoom,
        isCovering: chosenZoom >= 1,
        activeRotation: rotation,
        activeStraighten: straightenAngle,
        offsetX: 0,
        offsetY: 0,
        cropInsets: defaultInsets,
        measuredStage: null,
        pictureRatio: null,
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
    this.#chosenZoom = chosenZoom;
    this.#isCovering = chosenZoom >= 1;
    this.#uncontrolledRotation = rotation;
    this.#uncontrolledStraighten = straightenAngle;
    this.#minZoom = resolved.minZoom;
    this.#maxZoom = resolved.maxZoom;
    this.#resizeSnapPx = resolved.resizeSnapPx;
    this.#liveZoom = this.getState().activeZoom;
    this.#liveCropInsets = defaultInsets;
    this.#toldCrop = { zoom: chosenZoom, rotation, straightenAngle, offsetX: 0, offsetY: 0 };
  }

  /** `minZoom` and `maxZoom` count from the size at which the picture covers the stage. */
  static #resolveZoomLimits(
    minZoom: number,
    maxZoom: number,
    coverZoom: number,
  ): { readonly min: number; readonly max: number } {
    const min = Math.round(minZoom * coverZoom * 100) / 100;
    return { min, max: Math.max(min, maxZoom) };
  }

  static #deriveState(input: {
    readonly controlledZoom: number | undefined;
    readonly chosenZoom: number;
    readonly isCovering: boolean;
    readonly activeRotation: number;
    readonly activeStraighten: number;
    readonly offsetX: number;
    readonly offsetY: number;
    readonly cropInsets: ImageCropInsets;
    readonly measuredStage: ImageCropStageSize | null;
    readonly pictureRatio: number | null;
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
    const totalAngle = input.activeRotation + input.activeStraighten;
    const cover = resolveCropCover(
      { width: stageWidth, height: stageHeight },
      input.pictureRatio,
      totalAngle,
    );
    const limits = ImageCropperModel.#resolveZoomLimits(input.minZoom, input.maxZoom, cover.zoom);
    // A zoom from the app is shown as it is, even if a turned picture does not cover the stage then.
    const activeZoom =
      input.controlledZoom === undefined
        ? clampCropZoom(
            input.isCovering ? Math.max(input.chosenZoom, cover.zoom) : input.chosenZoom,
            limits.min,
            limits.max,
          )
        : clampCropZoom(
            input.controlledZoom,
            Math.min(input.minZoom, limits.min),
            Math.max(input.maxZoom, limits.max),
          );
    const offset = limitCropOffset(
      { x: input.offsetX, y: input.offsetY },
      cover,
      totalAngle,
      activeZoom,
    );

    return {
      activeZoom,
      activeRotation: input.activeRotation,
      activeStraighten: input.activeStraighten,
      offsetX: offset.x,
      offsetY: offset.y,
      cropInsets: input.cropInsets,
      measuredStage: input.measuredStage,
      pictureRatio: input.pictureRatio,
      stageWidth,
      stageHeight,
      safeAspectRatio,
      cropWidthPx,
      cropHeightPx,
      totalAngle,
      minZoom: limits.min,
      maxZoom: limits.max,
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
    if (
      this.#controlledZoom !== options.zoom ||
      this.#controlledRotation !== options.rotation ||
      this.#controlledStraighten !== options.straightenAngle
    ) {
      this.#isAwaitingApp = false;
    }
    this.#controlledZoom = options.zoom;
    this.#controlledRotation = options.rotation;
    this.#controlledStraighten = options.straightenAngle;
    this.#minZoom = options.minZoom;
    this.#maxZoom = options.maxZoom;
    this.#resizeSnapPx = options.resizeSnapPx;
    if (options.zoom !== undefined && options.zoom !== this.#toldCrop.zoom) {
      this.#chosenZoom = options.zoom;
      this.#isCovering = false;
    }

    const { aspectRatio, circularMask, reducedMotion } = options;
    this.syncStateSilent((prev) =>
      this.#derive({ ...prev, circularMask, reducedMotion }, aspectRatio),
    );
    this.#liveZoom = this.getState().activeZoom;
  }

  clampOffsets(
    rawX: number,
    rawY: number,
    zoomLevel: number,
  ): { readonly x: number; readonly y: number } {
    const { totalAngle } = this.getState();
    return limitCropOffset(
      { x: rawX, y: rawY },
      this.#resolveCover(totalAngle),
      totalAngle,
      zoomLevel,
    );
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

  /**
   * The crop, if something else than the user has changed it since the app last heard of it: a new
   * angle needs a larger picture, and a smaller zoom or stage leaves less room to move it.
   */
  takeAdjustedCrop(): ImageCropValue | null {
    const crop = this.getCropValue();
    const isZoomKnown = this.#controlledZoom !== undefined || crop.zoom === this.#toldCrop.zoom;
    if (
      this.#isAwaitingApp ||
      (isZoomKnown &&
        crop.offsetX === this.#toldCrop.offsetX &&
        crop.offsetY === this.#toldCrop.offsetY)
    ) {
      return null;
    }
    this.#liveOffsetX = crop.offsetX;
    this.#liveOffsetY = crop.offsetY;
    return this.#tell(crop);
  }

  buildCropValue(
    base: Omit<ImageCropValue, "frame" | "stage">,
    insets?: ImageCropInsets,
  ): ImageCropValue {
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
      stage: { width: state.stageWidth, height: state.stageHeight },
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
      // The same part of the picture stays in view.
      this.#liveOffsetX *= scaleX;
      this.#liveOffsetY *= scaleY;
    }
    this.#commit({ measuredStage: nextSize, cropInsets: nextInsets });
  }

  /** Takes the size of the picture's file. Its parts beside the stage are within reach from then on. */
  applyPictureSize(size: { readonly width: number; readonly height: number }): void {
    if (size.width > 0 && size.height > 0) {
      this.#commit({ pictureRatio: size.width / size.height });
    }
  }

  applyZoom(rawZoom: number): ImageCropValue {
    const state = this.getState();
    const nextZoom = clampCropZoom(rawZoom, state.minZoom, state.maxZoom);
    return this.#applyMove(nextZoom, { x: this.#liveOffsetX, y: this.#liveOffsetY });
  }

  applyPan(nextX: number, nextY: number): ImageCropValue {
    const state = this.getState();
    const zoom = this.#liveZoom;
    const offset = this.clampOffsets(nextX, nextY, zoom);
    this.#liveOffsetX = offset.x;
    this.#liveOffsetY = offset.y;
    this.#commit({});
    return this.#tell(
      this.buildCropValue({
        zoom,
        rotation: state.activeRotation,
        straightenAngle: state.activeStraighten,
        offsetX: offset.x,
        offsetY: offset.y,
      }),
    );
  }

  applyRotate90(): ImageCropValue {
    const state = this.getState();
    return this.#applyTurn((state.activeRotation + 90) % 360, state.activeStraighten);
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
    return { nextStraighten, crop: this.#applyTurn(state.activeRotation, nextStraighten) };
  }

  /** Zooms in around `anchor`, a place measured from the middle of the stage, and back out. */
  applyDoubleTapToggle(
    anchor: { readonly x: number; readonly y: number } = { x: 0, y: 0 },
  ): ImageCropValue {
    const state = this.getState();
    const { zoom: coverZoom } = this.#resolveCover(state.totalAngle);
    const restZoom = clampCropZoom(coverZoom, state.minZoom, state.maxZoom);
    if (state.activeZoom > restZoom + 0.01) {
      return this.#applyMove(restZoom, { x: 0, y: 0 });
    }
    const nextZoom = clampCropZoom(coverZoom * 2, state.minZoom, state.maxZoom);
    const zoomRatio = state.activeZoom > 0 ? nextZoom / state.activeZoom : 1;
    return this.#applyMove(nextZoom, {
      x: anchor.x - (anchor.x - state.offsetX) * zoomRatio,
      y: anchor.y - (anchor.y - state.offsetY) * zoomRatio,
    });
  }

  applyReset(): ImageCropValue {
    const defaultInsets: ImageCropInsets = {
      top: imageCropperDefaults.cropInset,
      right: imageCropperDefaults.cropInset,
      bottom: imageCropperDefaults.cropInset,
      left: imageCropperDefaults.cropInset,
    };
    this.#chosenZoom = clampCropZoom(1, this.#minZoom, this.#maxZoom);
    this.#isCovering = this.#chosenZoom >= 1;
    this.#uncontrolledRotation = 0;
    this.#uncontrolledStraighten = 0;
    this.#liveZoom = this.#chosenZoom;
    this.#liveOffsetX = 0;
    this.#liveOffsetY = 0;
    this.#liveCropInsets = defaultInsets;
    this.#commit({ cropInsets: defaultInsets, isManipulating: false });
    return this.#tell(
      this.buildCropValue(
        { zoom: this.#chosenZoom, rotation: 0, straightenAngle: 0, offsetX: 0, offsetY: 0 },
        defaultInsets,
      ),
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

  #resolveCover(angle: number): ReturnType<typeof resolveCropCover> {
    const { pictureRatio, stageHeight, stageWidth } = this.getState();
    return resolveCropCover({ width: stageWidth, height: stageHeight }, pictureRatio, angle);
  }

  #applyMove(
    zoom: number,
    wantedOffset: { readonly x: number; readonly y: number },
  ): ImageCropValue {
    const state = this.getState();
    const offset = this.clampOffsets(wantedOffset.x, wantedOffset.y, zoom);
    this.#isCovering = zoom >= this.#resolveCover(state.totalAngle).zoom;
    this.#chosenZoom = zoom;
    this.#liveZoom = zoom;
    this.#liveOffsetX = offset.x;
    this.#liveOffsetY = offset.y;
    this.#commit({});
    return this.#tell(
      this.buildCropValue({
        zoom,
        rotation: state.activeRotation,
        straightenAngle: state.activeStraighten,
        offsetX: offset.x,
        offsetY: offset.y,
      }),
    );
  }

  /** Turns the picture and makes it as large as it then has to be, or as small as it was before. */
  #applyTurn(rotation: number, straightenAngle: number): ImageCropValue {
    const { activeZoom, totalAngle } = this.getState();
    const angle = rotation + straightenAngle;
    const cover = this.#resolveCover(angle);
    const limits = ImageCropperModel.#resolveZoomLimits(this.#minZoom, this.#maxZoom, cover.zoom);
    this.#isCovering ||= activeZoom >= this.#resolveCover(totalAngle).zoom;
    const zoom = clampCropZoom(
      this.#isCovering ? Math.max(this.#chosenZoom, cover.zoom) : this.#chosenZoom,
      limits.min,
      limits.max,
    );
    const offset = limitCropOffset(
      { x: this.#liveOffsetX, y: this.#liveOffsetY },
      cover,
      angle,
      zoom,
    );
    this.#uncontrolledRotation = rotation;
    this.#uncontrolledStraighten = straightenAngle;
    this.#liveZoom = zoom;
    this.#liveOffsetX = offset.x;
    this.#liveOffsetY = offset.y;
    this.#commit({});
    return this.#tell(
      this.buildCropValue({
        zoom,
        rotation,
        straightenAngle,
        offsetX: offset.x,
        offsetY: offset.y,
      }),
    );
  }

  #tell(crop: ImageCropValue): ImageCropValue {
    this.#toldCrop = crop;
    this.#isAwaitingApp =
      (this.#controlledZoom ?? crop.zoom) !== crop.zoom ||
      (this.#controlledRotation ?? crop.rotation) !== crop.rotation ||
      (this.#controlledStraighten ?? crop.straightenAngle) !== crop.straightenAngle;
    return crop;
  }

  #derive(state: Readonly<ImageCropperState>, aspectRatio: number): ImageCropperState {
    return ImageCropperModel.#deriveState({
      controlledZoom: this.#controlledZoom,
      chosenZoom: this.#chosenZoom,
      isCovering: this.#isCovering,
      activeRotation: this.#controlledRotation ?? this.#uncontrolledRotation,
      activeStraighten: this.#controlledStraighten ?? this.#uncontrolledStraighten,
      offsetX: this.#liveOffsetX,
      offsetY: this.#liveOffsetY,
      cropInsets: state.cropInsets,
      measuredStage: state.measuredStage,
      pictureRatio: state.pictureRatio,
      aspectRatio,
      minZoom: this.#minZoom,
      maxZoom: this.#maxZoom,
      circularMask: state.circularMask,
      viewportFocused: state.viewportFocused,
      isResizingFrame: state.isResizingFrame,
      isManipulating: state.isManipulating,
      hoveredControl: state.hoveredControl,
      focusedControl: state.focusedControl,
      reducedMotion: state.reducedMotion,
    });
  }

  #commit(patch: Partial<ImageCropperState>): void {
    this.updateState((prev) => this.#derive({ ...prev, ...patch }, prev.safeAspectRatio));
  }
}
