import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useVolouxConfig, useVolouxContext } from "@voloux/ui/surface";

import { SwipeGestureController } from "../../shared/controllers/swipe_gesture_controller.js";
import { useTactileFeedback } from "../use-tactile-feedback/index.js";

import type { SwipeGestureOptions } from "../../shared/types/swipe_gesture_options.js";
import type { SwipeGestureResult } from "../../shared/types/swipe_gesture_result.js";
import type { SwipePointerEvent } from "../../shared/types/swipe_pointer_event.js";

export function useSwipeGesture(options: SwipeGestureOptions): SwipeGestureResult {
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
  const isRtl = useVolouxContext().direction === "rtl";
  const dirSign: -1 | 1 = options.axis === "horizontal" && isRtl ? -1 : 1;

  const [offsetPx, setOffsetPx] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const [direction, setDirection] = useState<-1 | 0 | 1>(0);

  const controllerRef = useRef<SwipeGestureController | null>(null);
  const onSwipeMoveRef = useRef(options.onSwipeMove);
  const onSwipeCommitRef = useRef(options.onSwipeCommit);
  const onSwipeCancelRef = useRef(options.onSwipeCancel);

  const getController = useCallback((): SwipeGestureController => {
    controllerRef.current ??= new SwipeGestureController();
    return controllerRef.current;
  }, []);

  useEffect(() => {
    onSwipeMoveRef.current = options.onSwipeMove;
    onSwipeCommitRef.current = options.onSwipeCommit;
    onSwipeCancelRef.current = options.onSwipeCancel;
  }, [options.onSwipeCancel, options.onSwipeCommit, options.onSwipeMove]);

  useEffect(
    () => (): void => {
      controllerRef.current?.dispose();
    },
    [],
  );

  const resetUiState = useCallback((): void => {
    setOffsetPx(0);
    setIsSwiping(false);
    setDirection(0);
  }, []);

  const onPointerDown = useCallback(
    (event: SwipePointerEvent): void => {
      getController().handlePointerDown(event, {
        enabled: isEnabled,
        axis: options.axis,
        onReset: resetUiState,
        getOnSwipeCancel: () => onSwipeCancelRef.current,
      });
    },
    [getController, isEnabled, options.axis, resetUiState],
  );

  const onPointerMove = useCallback(
    (event: SwipePointerEvent): void => {
      getController().handlePointerMove(event, {
        enabled: isEnabled,
        axis: options.axis,
        dirSign,
        allowPositive,
        allowNegative,
        maxOffsetPx,
        thresholdPx,
        rubberBand,
        onHaptic: (hapticEvent) => {
          tactile.trigger(hapticEvent);
        },
        onStateUpdate: (visualOffset, nextDirection) => {
          setIsSwiping(true);
          setOffsetPx(visualOffset);
          setDirection(nextDirection);
        },
        onSwipeMove: onSwipeMoveRef.current,
      });
    },
    [
      allowNegative,
      allowPositive,
      dirSign,
      getController,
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
      getController().handlePointerCancel(
        event,
        options.axis,
        resetUiState,
        onSwipeCancelRef.current,
      );
    },
    [getController, options.axis, resetUiState],
  );

  const onPointerUp = useCallback(
    (event: SwipePointerEvent): void => {
      getController().handlePointerUp(event, {
        enabled: isEnabled,
        axis: options.axis,
        thresholdPx,
        velocityThreshold,
        allowPositive,
        allowNegative,
        onReset: resetUiState,
        onHaptic: (hapticEvent) => {
          tactile.trigger(hapticEvent);
        },
        onSwipeCommit: onSwipeCommitRef.current,
        onSwipeCancel: onSwipeCancelRef.current,
      });
    },
    [
      allowNegative,
      allowPositive,
      getController,
      isEnabled,
      options.axis,
      resetUiState,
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

  const swipeDirections = useMemo(
    () =>
      isEnabled
        ? SwipeGestureController.resolveDirections({
            axis: options.axis,
            dirSign,
            allowPositive,
            allowNegative,
          })
        : undefined,
    [allowNegative, allowPositive, dirSign, isEnabled, options.axis],
  );
  const touchAction = isEnabled
    ? SwipeGestureController.resolveTouchAction(options.axis)
    : undefined;

  const activeOffsetPx = isEnabled ? offsetPx : 0;
  const activeIsSwiping = isEnabled && isSwiping;
  const activeDirection: -1 | 0 | 1 = isEnabled ? direction : 0;

  return useMemo(
    () => ({
      offsetPx: activeOffsetPx,
      isSwiping: activeIsSwiping,
      direction: activeDirection,
      handlers,
      swipeDirections,
      touchAction,
    }),
    [activeDirection, activeIsSwiping, activeOffsetPx, handlers, swipeDirections, touchAction],
  );
}
