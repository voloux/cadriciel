import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { computeRubberBandOffset } from "@voloux/ui/core";
import { useVolouxConfig } from "@voloux/ui/surface";

import { useTactileFeedback } from "./use-tactile-feedback.js";

interface PullPointerEvent {
  readonly pointerId?: number | undefined;
  readonly clientY: number;
}

interface PullToRefreshOptions {
  readonly enabled?: boolean | undefined;
  readonly refreshing?: boolean | undefined;
  readonly thresholdPx?: number | undefined;
  readonly isAtTop: () => boolean;
  readonly onRefresh?: (() => void) | undefined;
}

interface PullSession {
  readonly pointerId: number;
  readonly startY: number;
  distance: number;
  crossedThreshold: boolean;
}

export function usePullToRefresh(options: PullToRefreshOptions): {
  readonly pullDistance: number;
  readonly progress: number;
  readonly isPulling: boolean;
  readonly isReady: boolean;
  readonly handlers: {
    readonly onPointerDown: (event: PullPointerEvent) => void;
    readonly onPointerMove: (event: PullPointerEvent) => void;
    readonly onPointerUp: (event: PullPointerEvent) => void;
    readonly onPointerCancel: (event: PullPointerEvent) => void;
  };
} {
  const config = useVolouxConfig();
  const tactile = useTactileFeedback();

  const gesturesConfig = config.interaction.gestures;
  const isEnabled =
    gesturesConfig.enabled &&
    gesturesConfig.pullToRefresh &&
    (options.enabled ?? true) &&
    options.refreshing !== true;
  const thresholdPx = Math.max(1, options.thresholdPx ?? gesturesConfig.swipeThresholdPx);
  const rubberBand = gesturesConfig.rubberBand;

  const [pullDistance, setPullDistance] = useState(0);
  const [isPulling, setIsPulling] = useState(false);

  const sessionRef = useRef<PullSession | null>(null);
  const isAtTopRef = useRef(options.isAtTop);
  const onRefreshRef = useRef(options.onRefresh);

  useEffect(() => {
    isAtTopRef.current = options.isAtTop;
    onRefreshRef.current = options.onRefresh;
  }, [options.isAtTop, options.onRefresh]);

  const resetPull = useCallback((): void => {
    sessionRef.current = null;
    setIsPulling(false);
    setPullDistance(0);
  }, []);

  const onPointerDown = useCallback(
    (event: PullPointerEvent): void => {
      if (!isEnabled || !isAtTopRef.current()) {
        return;
      }

      sessionRef.current = {
        pointerId: event.pointerId ?? 0,
        startY: event.clientY,
        distance: 0,
        crossedThreshold: false,
      };
      setIsPulling(true);
    },
    [isEnabled],
  );

  const onPointerMove = useCallback(
    (event: PullPointerEvent): void => {
      const session = sessionRef.current;
      if (!isEnabled || session === null || session.pointerId !== (event.pointerId ?? 0)) {
        return;
      }

      const rawDeltaY = event.clientY - session.startY;
      if (rawDeltaY <= 0) {
        session.distance = 0;
        session.crossedThreshold = false;
        setPullDistance(0);
        return;
      }

      const distance = rubberBand
        ? computeRubberBandOffset({ overscrollDistance: rawDeltaY, dimension: thresholdPx * 2.5 })
        : Math.min(rawDeltaY, thresholdPx * 1.5);

      session.distance = distance;
      const reached = distance >= thresholdPx;

      if (reached && !session.crossedThreshold) {
        session.crossedThreshold = true;
        tactile.trigger("selection");
      } else if (!reached) {
        session.crossedThreshold = false;
      }

      setPullDistance(distance);
    },
    [isEnabled, rubberBand, tactile, thresholdPx],
  );

  const onPointerUp = useCallback(
    (event: PullPointerEvent): void => {
      const session = sessionRef.current;
      if (session === null || session.pointerId !== (event.pointerId ?? 0)) {
        return;
      }

      const shouldRefresh = isEnabled && session.distance >= thresholdPx;
      resetPull();

      if (shouldRefresh) {
        tactile.trigger("impactLight");
        onRefreshRef.current?.();
      }
    },
    [isEnabled, resetPull, tactile, thresholdPx],
  );

  const onPointerCancel = useCallback(
    (event: PullPointerEvent): void => {
      const session = sessionRef.current;
      if (session === null || session.pointerId !== (event.pointerId ?? 0)) {
        return;
      }
      resetPull();
    },
    [resetPull],
  );

  const handlers = useMemo(
    () => ({ onPointerDown, onPointerMove, onPointerUp, onPointerCancel }),
    [onPointerCancel, onPointerDown, onPointerMove, onPointerUp],
  );

  const activePullDistance = isEnabled ? pullDistance : 0;
  const activeIsPulling = isEnabled && isPulling;
  const progress = Math.min(1, activePullDistance / thresholdPx);
  const isReady = activePullDistance >= thresholdPx;

  return useMemo(
    () => ({
      pullDistance: activePullDistance,
      progress,
      isPulling: activeIsPulling,
      isReady,
      handlers,
    }),
    [activeIsPulling, activePullDistance, handlers, isReady, progress],
  );
}
