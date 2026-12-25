import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useVolouxConfig } from "@voloux/ui/surface";

import { PullToRefreshController } from "../../shared/controllers/pull_to_refresh_controller.js";
import { useTactileFeedback } from "../use-tactile-feedback/index.js";

import type { PullPointerEvent } from "../../shared/types/pull_pointer_event.js";
import type { PullToRefreshOptions } from "../../shared/types/pull_to_refresh_options.js";
import type { PullToRefreshResult } from "../../shared/types/pull_to_refresh_result.js";

export function usePullToRefresh(options: PullToRefreshOptions): PullToRefreshResult {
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

  const controllerRef = useRef<PullToRefreshController | null>(null);
  const isAtTopRef = useRef(options.isAtTop);
  const onRefreshRef = useRef(options.onRefresh);

  const getController = useCallback((): PullToRefreshController => {
    controllerRef.current ??= new PullToRefreshController();
    return controllerRef.current;
  }, []);

  useEffect(() => {
    isAtTopRef.current = options.isAtTop;
    onRefreshRef.current = options.onRefresh;
  }, [options.isAtTop, options.onRefresh]);

  const resetUiState = useCallback((): void => {
    setIsPulling(false);
    setPullDistance(0);
  }, []);

  const onPointerDown = useCallback(
    (event: PullPointerEvent): void => {
      getController().handlePointerDown(
        event,
        isEnabled,
        () => isAtTopRef.current(),
        () => {
          setIsPulling(true);
        },
      );
    },
    [getController, isEnabled],
  );

  const onPointerMove = useCallback(
    (event: PullPointerEvent): void => {
      getController().handlePointerMove(event, {
        enabled: isEnabled,
        thresholdPx,
        rubberBand,
        onReset: resetUiState,
        onDistanceChange: setPullDistance,
        onThresholdCrossed: () => {
          tactile.trigger("selection");
        },
      });
    },
    [getController, isEnabled, resetUiState, rubberBand, tactile, thresholdPx],
  );

  const onPointerUp = useCallback(
    (event: PullPointerEvent): void => {
      getController().handlePointerUp(event, {
        enabled: isEnabled,
        thresholdPx,
        onReset: resetUiState,
        onRefreshTriggered: () => {
          tactile.trigger("impactLight");
          onRefreshRef.current?.();
        },
      });
    },
    [getController, isEnabled, resetUiState, tactile, thresholdPx],
  );

  const onPointerCancel = useCallback(
    (event: PullPointerEvent): void => {
      getController().handlePointerCancel(event, resetUiState);
    },
    [getController, resetUiState],
  );

  const handlers = useMemo(
    () => ({ onPointerDown, onPointerMove, onPointerUp, onPointerCancel }),
    [onPointerCancel, onPointerDown, onPointerMove, onPointerUp],
  );

  const metrics = PullToRefreshController.computeMetrics(
    pullDistance,
    isPulling,
    isEnabled,
    thresholdPx,
  );

  return useMemo(
    () => ({
      pullDistance: metrics.pullDistance,
      progress: metrics.progress,
      isPulling: metrics.isPulling,
      isReady: metrics.isReady,
      handlers,
      swipeDirections: isEnabled ? PullToRefreshController.SWIPE_DIRECTIONS : undefined,
    }),
    [
      handlers,
      isEnabled,
      metrics.isPulling,
      metrics.isReady,
      metrics.progress,
      metrics.pullDistance,
    ],
  );
}
