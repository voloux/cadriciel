import { BaseController, createOpenChangeDetails, isBrowserShortcut } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { defaultLightboxMaxZoom } from "../constants/default_lightbox_max_zoom.js";
import { defaultLightboxMinZoom } from "../constants/default_lightbox_min_zoom.js";
import { defaultLightboxZoomStep } from "../constants/default_lightbox_zoom_step.js";
import { LightboxModel } from "../models/lightbox_model.js";
import { clampLightboxZoom } from "../utils/clamp_lightbox_zoom.js";

import type { BoundingRect, OpenChangeDetails, OpenChangeReason } from "@voloux/ui/core";

import type { LightboxKeyEvent } from "../types/lightbox_key_event.js";
import type { LightboxPoint } from "../types/lightbox_point.js";
import type { LightboxState } from "../types/lightbox_state.js";
import type { LightboxSyncOptions } from "../types/lightbox_sync_options.js";

export class LightboxController extends BaseController<LightboxState, LightboxModel> {
  /** How far a key moves the zoomed picture, in px. */
  static readonly KEY_PAN_PX = 80;

  #itemCount = 0;
  #isControlledIndex = false;
  #minZoom = defaultLightboxMinZoom;
  #maxZoom = defaultLightboxMaxZoom;
  #zoomStep = defaultLightboxZoomStep;
  #closeOnBackdrop = true;
  #isRtl = false;
  #doubleTapWindowMs = 300;
  #onOpenChange: ((open: boolean, details?: OpenChangeDetails) => void) | undefined;
  #onIndexChange: ((index: number) => void) | undefined;
  #pointerDownInsideContent = false;
  #isPressOnPicture = false;
  #lastClickTimeMs = 0;
  #lastPinchDoubleTapMs = 0;

  constructor(modelOrOpen?: LightboxModel | boolean, initialIndex = 0) {
    const model =
      modelOrOpen instanceof LightboxModel
        ? modelOrOpen
        : new LightboxModel(modelOrOpen === true, initialIndex);
    super(model);
  }

  /** How far the picture can be moved at present, or `null` before it is measured. */
  static resolvePanRoom(state: LightboxState): LightboxPoint | null {
    return LightboxModel.resolvePanRoom(state, state.zoom);
  }

  /** Whether an element is on the page without taking any width. */
  static isCollapsed(node: unknown): boolean {
    return (
      DomInteractionController.isHtmlElement(node) &&
      node.getClientRects().length > 0 &&
      node.offsetWidth === 0
    );
  }

  /**
   * The width that a picture without a size of its own gets, as many SVG files have only
   * proportions: all of the room, without losing them.
   */
  static resolveFilledWidth(roomWidth: string, roomHeight: string, ratio: number): string {
    return `min(${roomWidth}, ${roomHeight} * ${String(ratio)})`;
  }

  /** Keeps the current thumbnail in sight, and focused if another thumbnail had focus. */
  static revealActiveThumbnail(options: {
    readonly filmstrip: unknown;
    readonly thumbnail: unknown;
    readonly reducedMotion: boolean;
  }): void {
    const { filmstrip, thumbnail, reducedMotion } = options;
    if (
      !DomInteractionController.isHtmlElement(filmstrip) ||
      !DomInteractionController.isHtmlElement(thumbnail)
    ) {
      return;
    }
    if (filmstrip.contains(DomInteractionController.getActiveElement(filmstrip))) {
      thumbnail.focus({ preventScroll: true });
    }
    thumbnail.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "nearest",
      inline: "center",
    });
  }

  syncOptions(options: LightboxSyncOptions): void {
    this.#itemCount = options.itemCount;
    this.#isControlledIndex = options.controlledIndex !== undefined;
    this.#minZoom = options.minZoom;
    this.#maxZoom = options.maxZoom;
    this.#zoomStep = options.zoomStep;
    this.#closeOnBackdrop = options.closeOnBackdrop;
    this.#isRtl = options.isRtl;
    this.#doubleTapWindowMs = options.doubleTapWindowMs;
    this.#onOpenChange = options.onOpenChange;
    this.#onIndexChange = options.onIndexChange;
    this.model.syncExternal({
      open: options.open,
      itemCount: options.itemCount,
      initialIndex: options.initialIndex,
      controlledIndex: options.controlledIndex,
    });
  }

  updateIndex(nextIndex: number, onSelectionTactile?: () => void): void {
    if (this.#itemCount === 0) {
      return;
    }
    const { activeIndex } = this.getState();
    const wrapped = this.model.setActiveIndex(nextIndex, this.#itemCount, this.#isControlledIndex);
    if (wrapped !== activeIndex) {
      onSelectionTactile?.();
      this.#onIndexChange?.(wrapped);
    }
  }

  goNext(onSelectionTactile?: () => void): void {
    this.updateIndex(this.getState().activeIndex + 1, onSelectionTactile);
  }

  goPrev(onSelectionTactile?: () => void): void {
    this.updateIndex(this.getState().activeIndex - 1, onSelectionTactile);
  }

  requestClose(onImpactLight?: () => void, reason: OpenChangeReason = "close-button"): void {
    const details = createOpenChangeDetails(reason);
    this.#onOpenChange?.(false, details);
    if (details.isCanceled) {
      return;
    }
    this.model.resetTransform(1);
    onImpactLight?.();
  }

  zoomIn(onSelectionTactile?: () => void): void {
    this.model.setZoom(this.getState().zoom + this.#zoomStep, this.#minZoom, this.#maxZoom);
    onSelectionTactile?.();
  }

  zoomOut(onSelectionTactile?: () => void): void {
    this.model.setZoom(this.getState().zoom - this.#zoomStep, this.#minZoom, this.#maxZoom);
    onSelectionTactile?.();
  }

  setZoomLevel(nextZoom: number): void {
    this.model.setZoom(nextZoom, this.#minZoom, this.#maxZoom);
  }

  setPanOffset(nextX: number, nextY: number): void {
    this.model.setPan(nextX, nextY);
  }

  limitPan(pan: LightboxPoint, zoom: number): LightboxPoint {
    return this.model.limitPan(pan, zoom);
  }

  handleViewportMeasure(rect: BoundingRect): void {
    this.model.setViewport(rect);
  }

  handlePictureMeasure(rect: BoundingRect): void {
    this.model.setPicture(rect);
  }

  /** The zoom that a picture opens with, or the nearest to it that is allowed. */
  #resolveRestZoom(): number {
    return clampLightboxZoom(1, this.#minZoom, this.#maxZoom);
  }

  /** Zooms in on a place in the window, or in on the middle, and back out. */
  toggleZoom(point?: { readonly clientX: number; readonly clientY: number }): void {
    const restZoom = this.#resolveRestZoom();
    if (this.getState().zoom > restZoom) {
      this.model.resetTransform(restZoom);
      return;
    }
    const anchor =
      point === undefined ? undefined : this.model.resolveAnchor(point.clientX, point.clientY);
    this.model.setZoom(2, this.#minZoom, this.#maxZoom, anchor);
  }

  handlePinchDoubleTap(
    now: number,
    point?: { readonly clientX: number; readonly clientY: number },
  ): void {
    this.#lastPinchDoubleTapMs = now;
    this.toggleZoom(point);
  }

  handleBackdropPointerDown(): void {
    this.#pointerDownInsideContent = false;
  }

  handleBackdropClick(onImpactLight?: () => void): void {
    if (this.#pointerDownInsideContent) {
      this.#pointerDownInsideContent = false;
      return;
    }
    if (this.#closeOnBackdrop) {
      this.requestClose(onImpactLight, "backdrop-press");
    }
  }

  handleContentPointerDown(): void {
    this.#pointerDownInsideContent = true;
  }

  handleContentClick(): void {
    this.#pointerDownInsideContent = false;
  }

  /** Notes that the press that is about to reach the area around the picture is on the picture. */
  handlePicturePointerDown(): void {
    this.#isPressOnPicture = true;
  }

  handleViewportPointerDown(): void {
    this.#pointerDownInsideContent = this.#isPressOnPicture;
    this.#isPressOnPicture = false;
  }

  /**
   * Closes the lightbox when the area beside the picture is clicked. Browsers send the click of a
   * press on the picture here as well, because the area has captured the pointer.
   */
  handleViewportClick(
    now: number,
    point?: { readonly clientX: number; readonly clientY: number },
    onImpactLight?: () => void,
  ): void {
    if (this.#pointerDownInsideContent) {
      this.handleStageClick(now, point);
    } else {
      this.handleBackdropClick(onImpactLight);
    }
  }

  handleStageClick(
    now: number,
    point?: { readonly clientX: number; readonly clientY: number },
  ): void {
    this.#pointerDownInsideContent = false;
    if (now - this.#lastPinchDoubleTapMs <= this.#doubleTapWindowMs) {
      this.#lastClickTimeMs = 0;
      return;
    }
    if (now - this.#lastClickTimeMs <= this.#doubleTapWindowMs) {
      this.#lastClickTimeMs = 0;
      this.toggleZoom(point);
      return;
    }
    this.#lastClickTimeMs = now;
  }

  /**
   * How far an arrow key moves the zoomed picture, which shows what is in the direction of the
   * arrow. The horizontal keys belong to the gallery and do so with Shift, or with one picture.
   */
  #resolveKeyPan(event: LightboxKeyEvent): LightboxPoint | null {
    if (this.getState().zoom <= 1.01) {
      return null;
    }
    const step = LightboxController.KEY_PAN_PX;
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      return { x: 0, y: event.key === "ArrowUp" ? step : -step };
    }
    if (
      (event.key === "ArrowLeft" || event.key === "ArrowRight") &&
      (event.shiftKey === true || this.#itemCount <= 1)
    ) {
      return { x: event.key === "ArrowLeft" ? step : -step, y: 0 };
    }
    return null;
  }

  handleKeyDown(
    event: LightboxKeyEvent,
    callbacks?: { readonly onSelection: () => void; readonly onSnap: () => void },
  ): void {
    if (isBrowserShortcut(event)) {
      return;
    }
    const keyPan = this.#resolveKeyPan(event);
    if (keyPan !== null) {
      event.preventDefault();
      event.stopPropagation();
      const { panX, panY } = this.getState();
      this.model.setPan(panX + keyPan.x, panY + keyPan.y);
      return;
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      event.stopPropagation();
      if (this.#isRtl) {
        this.goPrev(callbacks?.onSelection);
      } else {
        this.goNext(callbacks?.onSelection);
      }
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      event.stopPropagation();
      if (this.#isRtl) {
        this.goNext(callbacks?.onSelection);
      } else {
        this.goPrev(callbacks?.onSelection);
      }
      return;
    }
    if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      event.stopPropagation();
      this.zoomIn(callbacks?.onSelection);
      return;
    }
    if (event.key === "-" || event.key === "_") {
      event.preventDefault();
      event.stopPropagation();
      this.zoomOut(callbacks?.onSelection);
      return;
    }
    if (event.key === "0") {
      event.preventDefault();
      event.stopPropagation();
      this.model.resetTransform(this.#resolveRestZoom());
      callbacks?.onSnap();
    }
  }
}
