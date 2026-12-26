import { GesturePhysicsController } from "@voloux/ui/core";
import { DragOwnershipController } from "@voloux/ui/primitives";

import { DomInteractionController } from "./dom_interaction_controller.js";

import type { HapticEvent } from "@voloux/ui/motion";
import type { SwipeDirection } from "@voloux/ui/primitives";

import type { SwipePointerEvent } from "../types/swipe_pointer_event.js";
import type { SwipeTrackingState } from "../types/swipe_tracking_state.js";

export class SwipeGestureController {
  #tracking: SwipeTrackingState | null = null;
  #stopReleaseWatch: (() => void) | null = null;

  static #getEventTimestampMs(timeStamp: number | undefined): number {
    if (timeStamp !== undefined && Number.isFinite(timeStamp) && timeStamp > 0) {
      return timeStamp;
    }
    return Date.now();
  }

  /** The directions in which a finger moves something along the axis. */
  static resolveDirections(options: {
    readonly axis: "horizontal" | "vertical";
    readonly dirSign: -1 | 1;
    readonly allowPositive: boolean;
    readonly allowNegative: boolean;
  }): readonly SwipeDirection[] {
    const [start, end]: readonly [SwipeDirection, SwipeDirection] =
      options.axis === "horizontal" ? ["left", "right"] : ["up", "down"];
    const [negative, positive] = options.dirSign === 1 ? [start, end] : [end, start];
    return [
      ...(options.allowNegative ? [negative] : []),
      ...(options.allowPositive ? [positive] : []),
    ];
  }

  /** The CSS `touch-action` that leaves drags along the axis to the page. */
  static resolveTouchAction(axis: "horizontal" | "vertical"): string {
    return axis === "horizontal" ? "pan-y pinch-zoom" : "pan-x pinch-zoom";
  }

  /**
   * Whether the browser scrolls something inside of the element instead. Content that is at its end
   * keeps a finger that moves on, unless that is a swipe.
   */
  static #isScroll(
    event: SwipePointerEvent,
    rawSigned: number,
    config: {
      readonly axis: "horizontal" | "vertical";
      readonly dirSign: -1 | 1;
      readonly allowPositive: boolean;
      readonly allowNegative: boolean;
    },
  ): boolean {
    const isPositive = rawSigned > 0;
    const resolve = (allowPositive: boolean): readonly SwipeDirection[] =>
      SwipeGestureController.resolveDirections({
        axis: config.axis,
        dirSign: config.dirSign,
        allowPositive,
        allowNegative: !allowPositive,
      });
    const isSwipe = isPositive ? config.allowPositive : config.allowNegative;
    return [...resolve(isPositive), ...(isSwipe ? [] : resolve(!isPositive))].some((direction) =>
      DragOwnershipController.scrollsInside(event, direction),
    );
  }

  stopReleaseWatch(): void {
    this.#stopReleaseWatch?.();
    this.#stopReleaseWatch = null;
  }

  dispose(): void {
    this.stopReleaseWatch();
    this.#tracking = null;
  }

  reset(onReset: () => void): void {
    this.stopReleaseWatch();
    this.#tracking = null;
    onReset();
  }

  handlePointerDown(
    event: SwipePointerEvent,
    config: {
      readonly enabled: boolean;
      readonly axis: "horizontal" | "vertical";
      readonly onReset: () => void;
      readonly getOnSwipeCancel: () => (() => void) | undefined;
    },
  ): void {
    if (!config.enabled || !DragOwnershipController.take(event, config.axis)) {
      return;
    }

    // The pointer is NOT captured here: capturing on pointerdown retargets pointerup/click to
    // this element, so taps on descendant buttons would never reach them. Capture is taken in
    // handlePointerMove once the gesture locks onto this hook's axis.
    const tracking: SwipeTrackingState = {
      pointerId: event.pointerId ?? 0,
      startX: event.clientX,
      startY: event.clientY,
      axisLock: "none",
      lastSignedOffset: 0,
      lastTimestampMs: SwipeGestureController.#getEventTimestampMs(event.timeStamp),
      velocityPxPerSec: 0,
      crossedThreshold: false,
      pointerCaptured: false,
    };
    const trackedAxis = config.axis;
    this.#tracking = tracking;

    // Without capture a release outside this element never reaches onPointerUp; drop the
    // gesture then so later hover moves of the same pointer are not read as a swipe.
    this.stopReleaseWatch();
    this.#stopReleaseWatch = DomInteractionController.watchPointerRelease(
      tracking.pointerId,
      () => {
        this.#stopReleaseWatch = null;
        if (this.#tracking !== tracking) {
          return;
        }
        const wasLocked = tracking.axisLock === trackedAxis;
        this.reset(config.onReset);
        if (wasLocked) {
          config.getOnSwipeCancel()?.();
        }
      },
    );
  }

  handlePointerMove(
    event: SwipePointerEvent,
    config: {
      readonly enabled: boolean;
      readonly axis: "horizontal" | "vertical";
      readonly dirSign: -1 | 1;
      readonly allowPositive: boolean;
      readonly allowNegative: boolean;
      readonly maxOffsetPx: number;
      readonly thresholdPx: number;
      readonly rubberBand: boolean;
      readonly onHaptic: (event: HapticEvent) => void;
      readonly onStateUpdate: (offsetPx: number, direction: -1 | 0 | 1) => void;
      readonly onSwipeMove?: ((offsetPx: number, progress: number) => void) | undefined;
    },
  ): void {
    const tracking = this.#tracking;
    if (!config.enabled || tracking === null || tracking.pointerId !== (event.pointerId ?? 0)) {
      return;
    }

    if (
      !tracking.pointerCaptured &&
      (DragOwnershipController.isReleased(event) || DragOwnershipController.isCapturedInside(event))
    ) {
      this.dispose();
      return;
    }

    const dx = event.clientX - tracking.startX;
    const dy = event.clientY - tracking.startY;
    const nextLock = GesturePhysicsController.resolveAxisLock({
      dx,
      dy,
      currentLock: tracking.axisLock,
    });
    tracking.axisLock = nextLock;

    if (nextLock !== config.axis) {
      return;
    }

    const rawDelta = config.axis === "horizontal" ? dx : dy;
    const rawSigned = rawDelta * config.dirSign;

    if (!tracking.pointerCaptured) {
      if (SwipeGestureController.#isScroll(event, rawSigned, config)) {
        this.dispose();
        return;
      }
      tracking.pointerCaptured = true;
      DomInteractionController.safeSetPointerCapture(event.currentTarget, tracking.pointerId);
    }

    let dampedSigned = rawSigned;
    if (rawSigned > 0 && !config.allowPositive) {
      dampedSigned = config.rubberBand
        ? GesturePhysicsController.computeRubberBandOffset({
            overscrollDistance: rawSigned,
            dimension: config.maxOffsetPx,
            resistance: 0.2,
          })
        : 0;
    } else if (rawSigned < 0 && !config.allowNegative) {
      dampedSigned = config.rubberBand
        ? GesturePhysicsController.computeRubberBandOffset({
            overscrollDistance: rawSigned,
            dimension: config.maxOffsetPx,
            resistance: 0.2,
          })
        : 0;
    } else if (Math.abs(rawSigned) > config.maxOffsetPx) {
      const sign = rawSigned < 0 ? -1 : 1;
      const overflow = Math.abs(rawSigned) - config.maxOffsetPx;
      dampedSigned = config.rubberBand
        ? sign *
          (config.maxOffsetPx +
            GesturePhysicsController.computeRubberBandOffset({
              overscrollDistance: overflow,
              dimension: config.maxOffsetPx,
            }))
        : sign * config.maxOffsetPx;
    }

    const nowMs = SwipeGestureController.#getEventTimestampMs(event.timeStamp);
    const dtMs = nowMs - tracking.lastTimestampMs;
    if (dtMs > 0) {
      const instantVelocity = ((dampedSigned - tracking.lastSignedOffset) / dtMs) * 1000;
      tracking.velocityPxPerSec =
        tracking.velocityPxPerSec === 0
          ? instantVelocity
          : tracking.velocityPxPerSec * 0.65 + instantVelocity * 0.35;
      tracking.lastTimestampMs = nowMs;
    }
    tracking.lastSignedOffset = dampedSigned;

    const absOffset = Math.abs(dampedSigned);
    const crossed = absOffset >= config.thresholdPx;
    if (crossed && !tracking.crossedThreshold) {
      tracking.crossedThreshold = true;
      config.onHaptic("selection");
    } else if (!crossed) {
      tracking.crossedThreshold = false;
    }

    const visualOffset = dampedSigned * config.dirSign;
    let nextDirection: -1 | 0 | 1 = 0;
    if (dampedSigned > 0) {
      nextDirection = 1;
    } else if (dampedSigned < 0) {
      nextDirection = -1;
    }

    config.onStateUpdate(visualOffset, nextDirection);

    const progress = Math.min(1, absOffset / config.thresholdPx);
    config.onSwipeMove?.(visualOffset, progress);
  }

  handlePointerCancel(
    event: SwipePointerEvent,
    axis: "horizontal" | "vertical",
    onReset: () => void,
    onSwipeCancel?: () => void,
  ): void {
    const tracking = this.#tracking;
    if (tracking === null || tracking.pointerId !== (event.pointerId ?? 0)) {
      return;
    }

    const wasLocked = tracking.axisLock === axis;
    DomInteractionController.safeReleasePointerCapture(event.currentTarget, event.pointerId ?? 0);
    this.reset(onReset);
    if (wasLocked) {
      onSwipeCancel?.();
    }
  }

  handlePointerUp(
    event: SwipePointerEvent,
    config: {
      readonly enabled: boolean;
      readonly axis: "horizontal" | "vertical";
      readonly thresholdPx: number;
      readonly velocityThreshold: number;
      readonly allowPositive: boolean;
      readonly allowNegative: boolean;
      readonly onReset: () => void;
      readonly onHaptic: (event: HapticEvent) => void;
      readonly onSwipeCommit?: ((direction: -1 | 1, velocityPxPerMs?: number) => void) | undefined;
      readonly onSwipeCancel?: ((velocityPxPerMs?: number) => void) | undefined;
    },
  ): void {
    const tracking = this.#tracking;
    if (tracking === null || tracking.pointerId !== (event.pointerId ?? 0)) {
      return;
    }

    const wasLocked = tracking.axisLock === config.axis;
    const finalSignedOffset = tracking.lastSignedOffset;
    const finalVelocity = tracking.velocityPxPerSec;

    DomInteractionController.safeReleasePointerCapture(event.currentTarget, event.pointerId ?? 0);
    this.reset(config.onReset);
    if (tracking.pointerCaptured) {
      DomInteractionController.ignoreClickAfterDrag();
    }

    if (!config.enabled || !wasLocked) {
      return;
    }

    const commit = GesturePhysicsController.resolveSwipeCommit({
      offset: finalSignedOffset,
      velocity: finalVelocity,
      thresholdPx: config.thresholdPx,
      velocityThreshold: config.velocityThreshold,
    });

    const releaseVelocityPxPerMs = finalVelocity / 1000;

    if (commit.committed && commit.direction === "positive" && config.allowPositive) {
      config.onHaptic("impactMedium");
      config.onSwipeCommit?.(1, releaseVelocityPxPerMs);
      return;
    }

    if (commit.committed && commit.direction === "negative" && config.allowNegative) {
      config.onHaptic("impactMedium");
      config.onSwipeCommit?.(-1, releaseVelocityPxPerMs);
      return;
    }

    config.onSwipeCancel?.(releaseVelocityPxPerMs);
  }
}
