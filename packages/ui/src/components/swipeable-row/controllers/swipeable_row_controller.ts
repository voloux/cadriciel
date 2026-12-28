import {
  BaseController,
  GesturePhysicsController,
  NestedEventGuard,
  isBrowserShortcut,
} from "@voloux/ui/core";
import { DragOwnershipController } from "@voloux/ui/primitives";

import { DomInteractionController } from "../../../shared/index.js";
import { isNestedInteractiveEvent } from "../../card/index.js";
import { isEditableKeyTarget } from "../../carousel/index.js";
import { MAX_SWIPE_OFFSET } from "../constants/max_swipe_offset.js";
import { SWIPE_REBOUND_TRANSITION } from "../constants/swipe_rebound_transition.js";
import { SwipeableRowModel } from "../models/swipeable_row_model.js";
import { applySwipeTransform } from "../utils/apply_swipe_transform.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { SwipeAction } from "../types/swipe_action.js";
import type { SwipeDragState } from "../types/swipe_drag_state.js";
import type { SwipeKeyEvent } from "../types/swipe_key_event.js";
import type { SwipePointerEvent } from "../types/swipe_pointer_event.js";
import type { SwipeableRowGestureContext } from "../types/swipeable_row_gesture_context.js";
import type { SwipeableRowState } from "../types/swipeable_row_state.js";

export class SwipeableRowController extends BaseController<SwipeableRowState, SwipeableRowModel> {
  #dragStart: SwipeDragState | null = null;
  #latestOffset = 0;
  #crossedThreshold: "none" | "positive" | "negative" = "none";

  constructor(model?: SwipeableRowModel) {
    super(model ?? new SwipeableRowModel());
  }

  setHovered(hovered: boolean): void {
    this.model.setHovered(hovered);
  }

  executeAction(action: SwipeAction, onTactile?: (event: HapticEvent) => void): void {
    onTactile?.("impactMedium");
    this.#latestOffset = 0;
    this.model.setOffsetX(0);
    action.onAction();
  }

  handlePointerDown(event: SwipePointerEvent, gesturesEnabled: boolean): void {
    if (
      !gesturesEnabled ||
      event.button !== 0 ||
      !DragOwnershipController.take(event, "horizontal")
    ) {
      return;
    }
    this.#dragStart = {
      x: event.clientX,
      y: event.clientY,
      time: Date.now(),
      startOffset: this.#latestOffset,
      pointerId: event.pointerId,
      axis: "none",
    };
    this.#crossedThreshold = "none";
    this.model.setDragging(true);
  }

  handlePointerMove(event: SwipePointerEvent, context: SwipeableRowGestureContext): void {
    const start = this.#dragStart;
    if (!context.gesturesEnabled || start === null) {
      return;
    }
    if (start.axis !== "horizontal" && DragOwnershipController.isCapturedInside(event)) {
      this.handlePointerCancel(event, context);
      return;
    }
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    const prevAxis = start.axis;
    const nextAxis = GesturePhysicsController.resolveAxisLock({ dx, dy, currentLock: prevAxis });
    start.axis = nextAxis;
    if (prevAxis === "none" && nextAxis === "horizontal") {
      if (DragOwnershipController.scrollsInside(event, dx < 0 ? "left" : "right")) {
        this.handlePointerCancel(event, context);
        return;
      }
      DomInteractionController.safeSetPointerCapture(event.currentTarget, start.pointerId);
    }
    if (nextAxis !== "horizontal") {
      return;
    }

    const hasLeading = context.leadingActions.length > 0;
    const hasTrailing = context.trailingActions.length > 0;
    const rawDelta = start.startOffset + dx * context.dirSign;
    let clamped = rawDelta;
    if (clamped > 0 && !hasLeading) {
      clamped = 0;
    }
    if (clamped < 0 && !hasTrailing) {
      clamped = 0;
    }
    const absDelta = Math.abs(clamped);
    if (absDelta > context.thresholdPx) {
      const excess = absDelta - context.thresholdPx;
      const damped = context.rubberBand
        ? context.thresholdPx +
          GesturePhysicsController.computeRubberBandOffset({
            overscrollDistance: excess,
            dimension: Math.max(1, MAX_SWIPE_OFFSET - context.thresholdPx),
          })
        : Math.min(MAX_SWIPE_OFFSET, absDelta);
      clamped = Math.sign(clamped) * Math.min(MAX_SWIPE_OFFSET, damped);
    } else {
      clamped = Math.max(-MAX_SWIPE_OFFSET, Math.min(MAX_SWIPE_OFFSET, clamped));
    }

    this.#latestOffset = clamped;
    const visualOffset = clamped * context.dirSign;
    applySwipeTransform(
      context.contentNode,
      visualOffset !== 0 ? `translate3d(${String(visualOffset)}px, 0, 0)` : "",
      "none",
    );

    let nextCrossed: "none" | "positive" | "negative" = "none";
    if (clamped >= context.thresholdPx) {
      nextCrossed = "positive";
    } else if (clamped <= -context.thresholdPx) {
      nextCrossed = "negative";
    }
    if (nextCrossed !== "none" && nextCrossed !== this.#crossedThreshold) {
      context.onTactile?.("selection");
    }
    this.#crossedThreshold = nextCrossed;
    this.model.setOffsetX(clamped);
  }

  handlePointerCancel(event: SwipePointerEvent, context: SwipeableRowGestureContext): void {
    const start = this.#dragStart;
    if (start === null) {
      return;
    }
    try {
      DomInteractionController.safeReleasePointerCapture(event.currentTarget, start.pointerId);
    } finally {
      this.#dragStart = null;
      this.#crossedThreshold = "none";
      this.#latestOffset = 0;
      applySwipeTransform(
        context.contentNode,
        "",
        context.reducedMotion ? "none" : SWIPE_REBOUND_TRANSITION,
      );
      this.model.resetSwipe();
    }
  }

  handlePointerEnd(
    event: SwipePointerEvent | undefined,
    context: SwipeableRowGestureContext,
  ): void {
    const start = this.#dragStart;
    if (start === null) {
      return;
    }
    try {
      DomInteractionController.safeReleasePointerCapture(event?.currentTarget, start.pointerId);
    } finally {
      this.#dragStart = null;
      this.#crossedThreshold = "none";
      this.model.setDragging(false);
    }

    if (start.axis !== "horizontal") {
      if (
        start.axis === "none" &&
        start.startOffset !== 0 &&
        event !== undefined &&
        !isNestedInteractiveEvent(event)
      ) {
        this.#latestOffset = 0;
        this.model.setOffsetX(0);
      }
      return;
    }
    const elapsedSec = Math.max(0.016, (Date.now() - start.time) / 1000);
    const delta = this.#latestOffset;
    const velocity = (delta - start.startOffset) / elapsedSec;
    const movedOutward =
      Math.sign(delta) !== Math.sign(start.startOffset) ||
      Math.abs(delta) > Math.abs(start.startOffset);

    const result = GesturePhysicsController.resolveSwipeCommit({
      offset: delta,
      velocity,
      thresholdPx: context.thresholdPx,
      velocityThreshold: context.velocityThreshold,
    });

    if (movedOutward && result.committed && result.direction !== "none") {
      this.#latestOffset = 0;
      this.model.setOffsetX(0);
      context.onTactile?.("impactMedium");
      if (result.direction === "positive") {
        context.leadingActions[0]?.onAction();
      } else {
        context.trailingActions[0]?.onAction();
      }
      context.onSwipeCommit?.(result.direction);
      return;
    }

    const snapThreshold = context.thresholdPx * 0.45;
    if (delta >= snapThreshold && context.leadingActions.length > 0) {
      const trayWidth = Math.min(
        MAX_SWIPE_OFFSET,
        Math.max(72, context.leadingActions.length * 76),
      );
      this.#latestOffset = trayWidth;
      this.model.setOffsetX(trayWidth);
      return;
    }
    if (delta <= -snapThreshold && context.trailingActions.length > 0) {
      const trayWidth = Math.min(
        MAX_SWIPE_OFFSET,
        Math.max(72, context.trailingActions.length * 76),
      );
      this.#latestOffset = -trayWidth;
      this.model.setOffsetX(-trayWidth);
      return;
    }

    this.#latestOffset = 0;
    this.model.setOffsetX(0);
  }

  handleKeyDown(event: SwipeKeyEvent, context: SwipeableRowGestureContext): void {
    if (
      context.isDisabled ||
      isBrowserShortcut(event) ||
      isEditableKeyTarget(event) ||
      NestedEventGuard.isFromPanel(event)
    ) {
      return;
    }
    if (event.key === "Escape") {
      if (this.#latestOffset !== 0) {
        event.preventDefault();
        this.#latestOffset = 0;
        this.model.setOffsetX(0);
        context.onTactile?.("selection");
      }
      return;
    }
    const revealLeadingKey = context.isRtl ? "ArrowLeft" : "ArrowRight";
    const revealTrailingKey = context.isRtl ? "ArrowRight" : "ArrowLeft";
    if (event.key === revealLeadingKey) {
      event.preventDefault();
      if (this.#latestOffset < 0) {
        this.#latestOffset = 0;
        this.model.setOffsetX(0);
        context.onTactile?.("selection");
      } else if (context.leadingActions.length > 0) {
        const trayWidth = Math.min(
          MAX_SWIPE_OFFSET,
          Math.max(72, context.leadingActions.length * 76),
        );
        this.#latestOffset = trayWidth;
        this.model.setOffsetX(trayWidth);
        context.onTactile?.("selection");
      }
      return;
    }
    if (event.key === revealTrailingKey) {
      event.preventDefault();
      if (this.#latestOffset > 0) {
        this.#latestOffset = 0;
        this.model.setOffsetX(0);
        context.onTactile?.("selection");
      } else if (context.trailingActions.length > 0) {
        const trayWidth = Math.min(
          MAX_SWIPE_OFFSET,
          Math.max(72, context.trailingActions.length * 76),
        );
        this.#latestOffset = -trayWidth;
        this.model.setOffsetX(-trayWidth);
        context.onTactile?.("selection");
      }
    }
  }

  protected override onUnmount(): void {
    this.#dragStart = null;
  }
}
