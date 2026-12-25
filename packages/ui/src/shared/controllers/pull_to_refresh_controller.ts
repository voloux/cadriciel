import { GesturePhysicsController } from "@voloux/ui/core";
import { DragOwnershipController } from "@voloux/ui/primitives";

import type { SwipeDirection } from "@voloux/ui/primitives";

import type { PullPointerEvent } from "../types/pull_pointer_event.js";
import type { PullSession } from "../types/pull_session.js";

export class PullToRefreshController {
  static readonly SWIPE_DIRECTIONS: readonly SwipeDirection[] = ["down"];

  #session: PullSession | null = null;

  static computeMetrics(
    pullDistance: number,
    isPulling: boolean,
    enabled: boolean,
    thresholdPx: number,
  ): {
    readonly pullDistance: number;
    readonly progress: number;
    readonly isPulling: boolean;
    readonly isReady: boolean;
  } {
    const activePullDistance = enabled ? pullDistance : 0;
    const activeIsPulling = enabled && isPulling;
    const progress = Math.min(1, activePullDistance / thresholdPx);
    const isReady = activePullDistance >= thresholdPx;
    return { pullDistance: activePullDistance, progress, isPulling: activeIsPulling, isReady };
  }

  reset(onReset: () => void): void {
    this.#session = null;
    onReset();
  }

  handlePointerDown(
    event: PullPointerEvent,
    enabled: boolean,
    isAtTop: () => boolean,
    onPullStart: () => void,
  ): void {
    if (!enabled || !isAtTop()) {
      return;
    }
    // A finger scrolls first what it can still scroll down, such as the page around the list.
    const isScroll =
      event.pointerType !== "mouse" && DragOwnershipController.canScroll(event, "down");
    if (isScroll || !DragOwnershipController.take(event, "vertical")) {
      return;
    }

    this.#session = {
      pointerId: event.pointerId ?? 0,
      startX: event.clientX ?? 0,
      startY: event.clientY,
      axisLock: "none",
      distance: 0,
      crossedThreshold: false,
    };
    onPullStart();
  }

  handlePointerMove(
    event: PullPointerEvent,
    config: {
      readonly enabled: boolean;
      readonly thresholdPx: number;
      readonly rubberBand: boolean;
      readonly onReset: () => void;
      readonly onDistanceChange: (distance: number) => void;
      readonly onThresholdCrossed: () => void;
    },
  ): void {
    const session = this.#session;
    if (!config.enabled || session === null || session.pointerId !== (event.pointerId ?? 0)) {
      return;
    }

    const rawDeltaY = event.clientY - session.startY;
    session.axisLock = GesturePhysicsController.resolveAxisLock({
      dx: (event.clientX ?? session.startX) - session.startX,
      dy: rawDeltaY,
      currentLock: session.axisLock,
    });
    if (
      session.axisLock === "horizontal" ||
      DragOwnershipController.isReleased(event) ||
      DragOwnershipController.isCapturedInside(event)
    ) {
      this.reset(config.onReset);
      return;
    }
    if (rawDeltaY <= 0) {
      session.distance = 0;
      session.crossedThreshold = false;
      config.onDistanceChange(0);
      return;
    }

    const distance = config.rubberBand
      ? GesturePhysicsController.computeRubberBandOffset({
          overscrollDistance: rawDeltaY,
          dimension: config.thresholdPx * 2.5,
        })
      : Math.min(rawDeltaY, config.thresholdPx * 1.5);

    session.distance = distance;
    const reached = distance >= config.thresholdPx;

    if (reached && !session.crossedThreshold) {
      session.crossedThreshold = true;
      config.onThresholdCrossed();
    } else if (!reached) {
      session.crossedThreshold = false;
    }

    config.onDistanceChange(distance);
  }

  handlePointerUp(
    event: PullPointerEvent,
    config: {
      readonly enabled: boolean;
      readonly thresholdPx: number;
      readonly onReset: () => void;
      readonly onRefreshTriggered: () => void;
    },
  ): void {
    const session = this.#session;
    if (session === null || session.pointerId !== (event.pointerId ?? 0)) {
      return;
    }

    const shouldRefresh = config.enabled && session.distance >= config.thresholdPx;
    this.reset(config.onReset);

    if (shouldRefresh) {
      config.onRefreshTriggered();
    }
  }

  handlePointerCancel(event: PullPointerEvent, onReset: () => void): void {
    const session = this.#session;
    if (session === null || session.pointerId !== (event.pointerId ?? 0)) {
      return;
    }
    this.reset(onReset);
  }
}
