import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { computeRubberBandOffset, resolveAxisLock, resolveSwipeCommit } from "@voloux/ui/core";
import { useVolouxConfig } from "@voloux/ui/surface";

import { safeReleasePointerCapture } from "../utils/safe-release-pointer-capture.js";
import { safeSetPointerCapture } from "../utils/safe-set-pointer-capture.js";
import { watchPointerRelease } from "../utils/watch-pointer-release.js";
import { useTactileFeedback } from "./use-tactile-feedback.js";

interface SwipePointerEvent {
  readonly pointerId?: number | undefined;
  readonly clientX: number;
  readonly clientY: number;
  readonly timeStamp?: number | undefined;
  readonly currentTarget?: unknown;
}

interface SwipeGestureOptions {
  readonly axis: "horizontal" | "vertical";
  readonly enabled?: boolean | undefined;
  readonly thresholdPx?: number | undefined;
  readonly velocityThreshold?: number | undefined;
  readonly allowPositive?: boolean | undefined;
  readonly allowNegative?: boolean | undefined;
  readonly maxOffsetPx?: number | undefined;
  readonly onSwipeMove?: ((offsetPx: number, progress: number) => void) | undefined;
  readonly onSwipeCommit?: ((direction: -1 | 1) => void) | undefined;
  readonly onSwipeCancel?: (() => void) | undefined;
}

interface SwipeTrackingState {
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  axisLock: "none" | "horizontal" | "vertical";
  lastSignedOffset: number;
  lastTimestampMs: number;
  velocityPxPerSec: number;
  crossedThreshold: boolean;
  pointerCaptured: boolean;
}

function getEventTimestampMs(timeStamp: number | undefined): number {
  if (timeStamp !== undefined && Number.isFinite(timeStamp) && timeStamp > 0) {
    return timeStamp;
  }
  return Date.now();
}

export function useSwipeGesture(options: SwipeGestureOptions): {
  readonly offsetPx: number;
  readonly isSwiping: boolean;
  readonly direction: -1 | 0 | 1;
  readonly handlers: {
    readonly onPointerDown: (event: SwipePointerEvent) => void;
    readonly onPointerMove: (event: SwipePointerEvent) => void;
    readonly onPointerUp: (event: SwipePointerEvent) => void;
    readonly onPointerCancel: (event: SwipePointerEvent) => void;
    readonly onLostPointerCapture: (event: SwipePointerEvent) => void;
  };
} {
  const config = useVolouxConfig();
  const tactile = useTactileFeedback();

  const gesturesConfig = config.interaction.gestures;
  const isEnabled = gesturesConfig.enabled && (options.enabled ?? true);
  const thresholdPx = Math.max(1, options.thresholdPx ?? gesturesConfig.swipeThresholdPx);
  const velocityThreshold = Math.max(
    1,
    options.velocityThreshold ?? gesturesConfig.swipeVelocityPxPerSec,
  );
  const allowPositive = options.allowPositive ?? true;
  const allowNegative = options.allowNegative ?? true;
  const maxOffsetPx = Math.max(thresholdPx, options.maxOffsetPx ?? thresholdPx * 2);
  const rubberBand = gesturesConfig.rubberBand;
  const dirSign = options.axis === "horizontal" && config.layout.direction === "rtl" ? -1 : 1;

  const [offsetPx, setOffsetPx] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const [direction, setDirection] = useState<-1 | 0 | 1>(0);

  const trackingRef = useRef<SwipeTrackingState | null>(null);
  const stopReleaseWatchRef = useRef<(() => void) | null>(null);
  const onSwipeMoveRef = useRef(options.onSwipeMove);
  const onSwipeCommitRef = useRef(options.onSwipeCommit);
  const onSwipeCancelRef = useRef(options.onSwipeCancel);

  useEffect(() => {
    onSwipeMoveRef.current = options.onSwipeMove;
    onSwipeCommitRef.current = options.onSwipeCommit;
    onSwipeCancelRef.current = options.onSwipeCancel;
  }, [options.onSwipeCancel, options.onSwipeCommit, options.onSwipeMove]);

  const stopReleaseWatch = useCallback((): void => {
    stopReleaseWatchRef.current?.();
    stopReleaseWatchRef.current = null;
  }, []);

  useEffect(
    () => (): void => {
      stopReleaseWatch();
    },
    [stopReleaseWatch],
  );

  const resetGesture = useCallback((): void => {
    stopReleaseWatch();
    trackingRef.current = null;
    setOffsetPx(0);
    setIsSwiping(false);
    setDirection(0);
  }, [stopReleaseWatch]);

  const onPointerDown = useCallback(
    (event: SwipePointerEvent): void => {
      if (!isEnabled) {
        return;
      }

      // The pointer is NOT captured here: capturing on pointerdown retargets pointerup/click to
      // this element, so taps on descendant buttons would never reach them. Capture is taken in
      // onPointerMove once the gesture locks onto this hook's axis.
      const tracking: SwipeTrackingState = {
        pointerId: event.pointerId ?? 0,
        startX: event.clientX,
        startY: event.clientY,
        axisLock: "none",
        lastSignedOffset: 0,
        lastTimestampMs: getEventTimestampMs(event.timeStamp),
        velocityPxPerSec: 0,
        crossedThreshold: false,
        pointerCaptured: false,
      };
      const trackedAxis = options.axis;
      trackingRef.current = tracking;

      // Without capture a release outside this element never reaches onPointerUp; drop the
      // gesture then so later hover moves of the same pointer are not read as a swipe.
      stopReleaseWatch();
      stopReleaseWatchRef.current = watchPointerRelease(tracking.pointerId, () => {
        stopReleaseWatchRef.current = null;
        if (trackingRef.current !== tracking) {
          return;
        }
        const wasLocked = tracking.axisLock === trackedAxis;
        resetGesture();
        if (wasLocked) {
          onSwipeCancelRef.current?.();
        }
      });
    },
    [isEnabled, options.axis, resetGesture, stopReleaseWatch],
  );

  const onPointerMove = useCallback(
    (event: SwipePointerEvent): void => {
      const tracking = trackingRef.current;
      if (!isEnabled || tracking === null || tracking.pointerId !== (event.pointerId ?? 0)) {
        return;
      }

      const dx = event.clientX - tracking.startX;
      const dy = event.clientY - tracking.startY;
      const nextLock = resolveAxisLock({ dx, dy, currentLock: tracking.axisLock });
      tracking.axisLock = nextLock;

      if (nextLock !== options.axis) {
        return;
      }

      if (!tracking.pointerCaptured) {
        tracking.pointerCaptured = true;
        safeSetPointerCapture(event.currentTarget, tracking.pointerId);
      }

      const rawDelta = options.axis === "horizontal" ? dx : dy;
      const rawSigned = rawDelta * dirSign;

      let dampedSigned = rawSigned;
      if (rawSigned > 0 && !allowPositive) {
        dampedSigned = rubberBand
          ? computeRubberBandOffset({
              overscrollDistance: rawSigned,
              dimension: maxOffsetPx,
              resistance: 0.2,
            })
          : 0;
      } else if (rawSigned < 0 && !allowNegative) {
        dampedSigned = rubberBand
          ? computeRubberBandOffset({
              overscrollDistance: rawSigned,
              dimension: maxOffsetPx,
              resistance: 0.2,
            })
          : 0;
      } else if (Math.abs(rawSigned) > maxOffsetPx) {
        const sign = rawSigned < 0 ? -1 : 1;
        const overflow = Math.abs(rawSigned) - maxOffsetPx;
        dampedSigned = rubberBand
          ? sign *
            (maxOffsetPx +
              computeRubberBandOffset({ overscrollDistance: overflow, dimension: maxOffsetPx }))
          : sign * maxOffsetPx;
      }

      const nowMs = getEventTimestampMs(event.timeStamp);
      const dtMs = nowMs - tracking.lastTimestampMs;
      if (dtMs > 0) {
        tracking.velocityPxPerSec = ((dampedSigned - tracking.lastSignedOffset) / dtMs) * 1000;
        tracking.lastTimestampMs = nowMs;
      }
      tracking.lastSignedOffset = dampedSigned;

      const absOffset = Math.abs(dampedSigned);
      const crossed = absOffset >= thresholdPx;
      if (crossed && !tracking.crossedThreshold) {
        tracking.crossedThreshold = true;
        tactile.trigger("selection");
      } else if (!crossed) {
        tracking.crossedThreshold = false;
      }

      const visualOffset = dampedSigned * dirSign;
      let nextDirection: -1 | 0 | 1 = 0;
      if (dampedSigned > 0) {
        nextDirection = 1;
      } else if (dampedSigned < 0) {
        nextDirection = -1;
      }

      setIsSwiping(true);
      setOffsetPx(visualOffset);
      setDirection(nextDirection);

      const progress = Math.min(1, absOffset / thresholdPx);
      onSwipeMoveRef.current?.(visualOffset, progress);
    },
    [
      allowNegative,
      allowPositive,
      dirSign,
      isEnabled,
      maxOffsetPx,
      options.axis,
      rubberBand,
      tactile,
      thresholdPx,
    ],
  );

  const cancelPointer = useCallback(
    (event: SwipePointerEvent): void => {
      const tracking = trackingRef.current;
      if (tracking === null || tracking.pointerId !== (event.pointerId ?? 0)) {
        return;
      }

      const wasLocked = tracking.axisLock === options.axis;
      safeReleasePointerCapture(event.currentTarget, event.pointerId ?? 0);
      resetGesture();
      if (wasLocked) {
        onSwipeCancelRef.current?.();
      }
    },
    [options.axis, resetGesture],
  );

  const onPointerUp = useCallback(
    (event: SwipePointerEvent): void => {
      const tracking = trackingRef.current;
      if (tracking === null || tracking.pointerId !== (event.pointerId ?? 0)) {
        return;
      }

      const wasLocked = tracking.axisLock === options.axis;
      const finalSignedOffset = tracking.lastSignedOffset;
      const finalVelocity = tracking.velocityPxPerSec;

      safeReleasePointerCapture(event.currentTarget, event.pointerId ?? 0);
      resetGesture();

      if (!isEnabled || !wasLocked) {
        return;
      }

      const commit = resolveSwipeCommit({
        offset: finalSignedOffset,
        velocity: finalVelocity,
        thresholdPx,
        velocityThreshold,
      });

      if (commit.committed && commit.direction === "positive" && allowPositive) {
        tactile.trigger("impactMedium");
        onSwipeCommitRef.current?.(1);
        return;
      }

      if (commit.committed && commit.direction === "negative" && allowNegative) {
        tactile.trigger("impactMedium");
        onSwipeCommitRef.current?.(-1);
        return;
      }

      onSwipeCancelRef.current?.();
    },
    [
      allowNegative,
      allowPositive,
      isEnabled,
      options.axis,
      resetGesture,
      tactile,
      thresholdPx,
      velocityThreshold,
    ],
  );

  const handlers = useMemo(
    () => ({
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: cancelPointer,
      onLostPointerCapture: cancelPointer,
    }),
    [cancelPointer, onPointerDown, onPointerMove, onPointerUp],
  );

  const activeOffsetPx = isEnabled ? offsetPx : 0;
  const activeIsSwiping = isEnabled && isSwiping;
  const activeDirection: -1 | 0 | 1 = isEnabled ? direction : 0;

  return useMemo(
    () => ({
      offsetPx: activeOffsetPx,
      isSwiping: activeIsSwiping,
      direction: activeDirection,
      handlers,
    }),
    [activeDirection, activeIsSwiping, activeOffsetPx, handlers],
  );
}
