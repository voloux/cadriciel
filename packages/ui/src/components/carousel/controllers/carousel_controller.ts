import {
  BaseController,
  CollectionController,
  GesturePhysicsController,
  NestedEventGuard,
  isBrowserShortcut,
} from "@voloux/ui/core";
import { DragOwnershipController } from "@voloux/ui/primitives";

import { DomInteractionController } from "../../../shared/index.js";
import { CAROUSEL_SNAP_TRANSITION } from "../constants/carousel_snap_transition.js";
import { CAROUSEL_WHEEL_NAV_COOLDOWN_MS } from "../constants/carousel_wheel_nav_cooldown_ms.js";
import { CAROUSEL_WHEEL_NAV_MIN_DELTA_X } from "../constants/carousel_wheel_nav_min_delta_x.js";
import { CarouselModel } from "../models/carousel_model.js";
import { applyCarouselTrackStyle } from "../utils/apply_carousel_track_style.js";
import { isEditableKeyTarget } from "../utils/is_editable_key_target.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { CarouselDragState } from "../types/carousel_drag_state.js";
import type { CarouselGestureContext } from "../types/carousel_gesture_context.js";
import type { CarouselKeyEvent } from "../types/carousel_key_event.js";
import type { CarouselModelOptions } from "../types/carousel_model_options.js";
import type { CarouselPointerEvent } from "../types/carousel_pointer_event.js";
import type { CarouselState } from "../types/carousel_state.js";
import type { CarouselWheelEvent } from "../types/carousel_wheel_event.js";

export class CarouselController extends BaseController<CarouselState, CarouselModel> {
  readonly #collectionController: CollectionController<string>;
  #dragStart: CarouselDragState | null = null;
  #lastWheelNavMs = 0;

  constructor(modelOrOptions: CarouselModel | CarouselModelOptions) {
    const model =
      modelOrOptions instanceof CarouselModel ? modelOrOptions : new CarouselModel(modelOrOptions);
    super(model);
    this.#collectionController = new CollectionController<string>(model.getCollectionModel());
  }

  /**
   * Keeps the box around the track from scrolling. Browsers scroll to what gets the focus, and
   * Safari does so while its slide is still on the way, which would leave the slide out of sight.
   */
  static keepUnscrolled(viewport: unknown): (() => void) | undefined {
    if (!DomInteractionController.isHtmlElement(viewport)) {
      return undefined;
    }
    const handleScroll = (): void => {
      const { x, y } = DomInteractionController.readScrollOffset(viewport);
      if (x !== 0 || y !== 0) {
        DomInteractionController.scrollToPoint(viewport, { x: 0, y: 0 });
      }
    };
    viewport.addEventListener("scroll", handleScroll);
    return (): void => {
      viewport.removeEventListener("scroll", handleScroll);
    };
  }

  getCollectionController(): CollectionController<string> {
    return this.#collectionController;
  }

  syncOptions(options: CarouselModelOptions): void {
    this.model.syncOptions(options);
  }

  goToIndex(
    targetIndex: number,
    useLoop: boolean,
    onIndexChange?: (index: number) => void,
    onTactile?: (event: HapticEvent) => void,
  ): boolean {
    const result = this.model.goToIndex(targetIndex, useLoop);
    if (!result.changed) {
      if (result.hitBoundary) {
        onTactile?.("boundary");
      }
      return false;
    }
    onTactile?.("selection");
    onIndexChange?.(result.nextIndex);
    return true;
  }

  goNext(
    onIndexChange?: (index: number) => void,
    onTactile?: (event: HapticEvent) => void,
  ): boolean {
    return this.goToIndex(
      this.getState().activeIndex + 1,
      this.model.isLoop(),
      onIndexChange,
      onTactile,
    );
  }

  goPrev(
    onIndexChange?: (index: number) => void,
    onTactile?: (event: HapticEvent) => void,
  ): boolean {
    return this.goToIndex(
      this.getState().activeIndex - 1,
      this.model.isLoop(),
      onIndexChange,
      onTactile,
    );
  }

  handleHoveredChange(hovered: boolean): void {
    this.model.setHovered(hovered);
  }

  handleFocusedChange(focused: boolean): void {
    this.model.setFocused(focused);
  }

  setPrevState(patch: {
    readonly hovered?: boolean | undefined;
    readonly pressed?: boolean | undefined;
    readonly focused?: boolean | undefined;
  }): void {
    this.model.setPrevState(patch);
  }

  setNextState(patch: {
    readonly hovered?: boolean | undefined;
    readonly pressed?: boolean | undefined;
    readonly focused?: boolean | undefined;
  }): void {
    this.model.setNextState(patch);
  }

  handleKeyDown(
    event: CarouselKeyEvent,
    options: {
      readonly isRtl: boolean;
      readonly onIndexChange?: ((index: number) => void) | undefined;
      readonly onTactile?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    if (
      isBrowserShortcut(event) ||
      isEditableKeyTarget(event) ||
      NestedEventGuard.isFromPanel(event)
    ) {
      return;
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      event.stopPropagation();
      if (options.isRtl) {
        this.goPrev(options.onIndexChange, options.onTactile);
      } else {
        this.goNext(options.onIndexChange, options.onTactile);
      }
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      event.stopPropagation();
      if (options.isRtl) {
        this.goNext(options.onIndexChange, options.onTactile);
      } else {
        this.goPrev(options.onIndexChange, options.onTactile);
      }
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      event.stopPropagation();
      this.goToIndex(0, false, options.onIndexChange, options.onTactile);
      return;
    }
    if (event.key === "End" && this.model.getSlideCount() > 0) {
      event.preventDefault();
      event.stopPropagation();
      this.goToIndex(
        this.model.getSlideCount() - 1,
        false,
        options.onIndexChange,
        options.onTactile,
      );
    }
  }

  handleTrackPointerDown(event: CarouselPointerEvent, gesturesEnabled: boolean): void {
    if (
      !gesturesEnabled ||
      this.model.getSlideCount() <= 1 ||
      event.button !== 0 ||
      !DragOwnershipController.take(event, "horizontal")
    ) {
      return;
    }
    const now = Date.now();
    this.#dragStart = {
      x: event.clientX,
      y: event.clientY ?? 0,
      pointerId: event.pointerId,
      axisLock: "none",
      captured: false,
      hitBoundary: false,
      lastX: event.clientX,
      lastTime: now,
      velocityPxPerSec: 0,
    };
  }

  handleTrackPointerMove(event: CarouselPointerEvent, context: CarouselGestureContext): void {
    const start = this.#dragStart;
    if (!context.gesturesEnabled || start === null) {
      return;
    }
    if (
      !start.captured &&
      (DragOwnershipController.isReleased(event) || DragOwnershipController.isCapturedInside(event))
    ) {
      this.#dragStart = null;
      return;
    }

    const rawDx = event.clientX - start.x;
    const rawDy = (event.clientY ?? start.y) - start.y;
    const nextLock = GesturePhysicsController.resolveAxisLock({
      dx: rawDx,
      dy: rawDy,
      currentLock: start.axisLock,
    });
    start.axisLock = nextLock;

    if (nextLock !== "horizontal") {
      return;
    }

    if (!start.captured) {
      if (DragOwnershipController.scrollsInside(event, rawDx < 0 ? "left" : "right")) {
        this.#dragStart = null;
        return;
      }
      start.captured = true;
      DomInteractionController.safeSetPointerCapture(event.currentTarget, start.pointerId);
    }

    const now = Date.now();
    const dtSec = Math.max(0.008, (now - start.lastTime) / 1000);
    start.velocityPxPerSec = (event.clientX - start.lastX) / dtSec;
    start.lastX = event.clientX;
    start.lastTime = now;

    const activeIndex = this.getState().activeIndex;
    const slideCount = this.model.getSlideCount();
    const loop = this.model.isLoop();
    const logicalDelta = rawDx * context.dirSign;
    const isOverDraggingStart = !loop && activeIndex === 0 && logicalDelta > 0;
    const isOverDraggingEnd = !loop && activeIndex === slideCount - 1 && logicalDelta < 0;

    let effectiveLogicalOffset = logicalDelta;
    if (isOverDraggingStart || isOverDraggingEnd) {
      if (!start.hitBoundary) {
        start.hitBoundary = true;
        context.onTactile?.("boundary");
      }
      effectiveLogicalOffset = context.rubberBand
        ? GesturePhysicsController.computeRubberBandOffset({
            overscrollDistance: logicalDelta,
            dimension: 160,
          })
        : 0;
    } else {
      start.hitBoundary = false;
    }

    const visualOffset = effectiveLogicalOffset * context.dirSign;
    applyCarouselTrackStyle(
      context.trackNode,
      `translate3d(calc(${String(context.baseTranslatePct)}% + ${String(visualOffset)}px), 0, 0)`,
      "none",
    );
  }

  handleTrackPointerCancel(event: CarouselPointerEvent, context: CarouselGestureContext): void {
    const start = this.#dragStart;
    try {
      if (start?.captured === true) {
        DomInteractionController.safeReleasePointerCapture(event.currentTarget, start.pointerId);
      }
    } finally {
      this.#dragStart = null;
      applyCarouselTrackStyle(
        context.trackNode,
        `translate3d(${String(context.baseTranslatePct)}%, 0, 0)`,
        context.reducedMotion ? "none" : CAROUSEL_SNAP_TRANSITION,
      );
    }
  }

  handleTrackPointerUp(event: CarouselPointerEvent, context: CarouselGestureContext): void {
    const start = this.#dragStart;
    if (start === null) {
      return;
    }
    const wasHorizontal = start.axisLock === "horizontal";
    let projected = 0;
    try {
      if (wasHorizontal) {
        const logicalDelta = (event.clientX - start.x) * context.dirSign;
        projected = GesturePhysicsController.projectSnapVelocity({
          position: logicalDelta,
          velocity: start.velocityPxPerSec * context.dirSign,
          decelerationRate: 0.992,
        });
      }
    } finally {
      if (start.captured) {
        DomInteractionController.safeReleasePointerCapture(event.currentTarget, start.pointerId);
      }
      this.#dragStart = null;
      applyCarouselTrackStyle(
        context.trackNode,
        `translate3d(${String(context.baseTranslatePct)}%, 0, 0)`,
        context.reducedMotion ? "none" : CAROUSEL_SNAP_TRANSITION,
      );
    }
    if (!wasHorizontal) {
      return;
    }
    const commitThreshold = Math.min(40, context.swipeThresholdPx);
    if (projected <= -commitThreshold) {
      this.goNext(context.onIndexChange, context.onTactile);
    } else if (projected >= commitThreshold) {
      this.goPrev(context.onIndexChange, context.onTactile);
    }
  }

  handleTrackWheel(
    event: CarouselWheelEvent,
    options: {
      readonly gesturesEnabled: boolean;
      readonly dirSign: -1 | 1;
      readonly onIndexChange?: ((index: number) => void) | undefined;
      readonly onTactile?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    if (!options.gesturesEnabled || this.model.getSlideCount() <= 1) {
      return;
    }
    if (
      Math.abs(event.deltaX) <= Math.abs(event.deltaY) ||
      Math.abs(event.deltaX) < CAROUSEL_WHEEL_NAV_MIN_DELTA_X
    ) {
      return;
    }
    const now = Date.now();
    if (now - this.#lastWheelNavMs < CAROUSEL_WHEEL_NAV_COOLDOWN_MS) {
      return;
    }
    this.#lastWheelNavMs = now;
    event.preventDefault?.();
    const logicalWheel = event.deltaX * options.dirSign;
    if (logicalWheel > 0) {
      this.goNext(options.onIndexChange, options.onTactile);
    } else {
      this.goPrev(options.onIndexChange, options.onTactile);
    }
  }

  protected override onUnmount(): void {
    this.#dragStart = null;
  }
}
