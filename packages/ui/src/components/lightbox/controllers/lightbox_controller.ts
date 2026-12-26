import { BaseController, createOpenChangeDetails } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { defaultLightboxMaxZoom } from "../constants/default_lightbox_max_zoom.js";
import { defaultLightboxMinZoom } from "../constants/default_lightbox_min_zoom.js";
import { defaultLightboxZoomStep } from "../constants/default_lightbox_zoom_step.js";
import { LightboxModel } from "../models/lightbox_model.js";

import type { OpenChangeDetails, OpenChangeReason } from "@voloux/ui/core";

import type { LightboxKeyEvent } from "../types/lightbox_key_event.js";
import type { LightboxState } from "../types/lightbox_state.js";
import type { LightboxSyncOptions } from "../types/lightbox_sync_options.js";

export class LightboxController extends BaseController<LightboxState, LightboxModel> {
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
  #lastClickTimeMs = 0;
  #lastPinchDoubleTapMs = 0;

  constructor(modelOrOpen?: LightboxModel | boolean, initialIndex = 0) {
    const model =
      modelOrOpen instanceof LightboxModel
        ? modelOrOpen
        : new LightboxModel(modelOrOpen === true, initialIndex);
    super(model);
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

  toggleZoom(): void {
    if (this.getState().zoom > this.#minZoom) {
      this.model.resetTransform(this.#minZoom);
      return;
    }
    this.model.setZoom(2, this.#minZoom, this.#maxZoom);
  }

  handlePinchDoubleTap(now: number): void {
    this.#lastPinchDoubleTapMs = now;
    this.toggleZoom();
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

  handleStageClick(now: number): void {
    this.#pointerDownInsideContent = false;
    if (now - this.#lastPinchDoubleTapMs <= this.#doubleTapWindowMs) {
      this.#lastClickTimeMs = 0;
      return;
    }
    if (now - this.#lastClickTimeMs <= this.#doubleTapWindowMs) {
      this.#lastClickTimeMs = 0;
      this.toggleZoom();
      return;
    }
    this.#lastClickTimeMs = now;
  }

  handleKeyDown(
    event: LightboxKeyEvent,
    callbacks?: { readonly onSelection: () => void; readonly onSnap: () => void },
  ): void {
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
      this.model.resetTransform(this.#minZoom);
      callbacks?.onSnap();
    }
  }
}
