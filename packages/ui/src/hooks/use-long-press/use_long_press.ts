import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useVolouxConfig } from "@voloux/ui/surface";

import { LongPressController } from "../../shared/controllers/long_press_controller.js";
import { useTactileFeedback } from "../use-tactile-feedback/index.js";

import type { LongPressOptions } from "../../shared/types/long_press_options.js";
import type { LongPressPointerEvent } from "../../shared/types/long_press_pointer_event.js";
import type { LongPressResult } from "../../shared/types/long_press_result.js";

export function useLongPress(options: LongPressOptions): LongPressResult {
  const config = useVolouxConfig();
  const tactile = useTactileFeedback();

  const gesturesConfig = config.interaction.gestures;
  const isEnabled = gesturesConfig.enabled && (options.enabled ?? true);
  const delayMs = Math.max(0, options.delayMs ?? gesturesConfig.longPressDelayMs);
  const touchOnly = options.touchOnly === true;
  const moveThresholdPx = Math.max(
    0,
    options.moveThresholdPx ?? LongPressController.DEFAULT_MOVE_THRESHOLD_PX,
  );

  const [isPressing, setIsPressing] = useState(false);

  const controllerRef = useRef<LongPressController | null>(null);
  const onLongPressRef = useRef(options.onLongPress);
  const onLongPressStartRef = useRef(options.onLongPressStart);
  const onLongPressEndRef = useRef(options.onLongPressEnd);

  const getController = useCallback((): LongPressController => {
    controllerRef.current ??= new LongPressController();
    return controllerRef.current;
  }, []);

  useEffect(() => {
    onLongPressRef.current = options.onLongPress;
    onLongPressStartRef.current = options.onLongPressStart;
    onLongPressEndRef.current = options.onLongPressEnd;
  }, [options.onLongPress, options.onLongPressEnd, options.onLongPressStart]);

  useEffect(
    () => (): void => {
      controllerRef.current?.dispose();
    },
    [],
  );

  const cancelPress = useCallback((): void => {
    getController().cancel(setIsPressing, () => onLongPressEndRef.current);
  }, [getController]);

  const onPointerDown = useCallback(
    (event: LongPressPointerEvent): void => {
      getController().handlePointerDown(event, {
        enabled: isEnabled,
        delayMs,
        touchOnly,
        onPressingChange: setIsPressing,
        onTriggerHaptic: () => {
          tactile.trigger("impactMedium");
        },
        getOnLongPress: () => onLongPressRef.current,
        getOnLongPressStart: () => onLongPressStartRef.current,
        getOnLongPressEnd: () => onLongPressEndRef.current,
      });
    },
    [delayMs, getController, isEnabled, tactile, touchOnly],
  );

  const onPointerMove = useCallback(
    (event: LongPressPointerEvent): void => {
      getController().handlePointerMove(
        event,
        moveThresholdPx,
        setIsPressing,
        () => onLongPressEndRef.current,
      );
    },
    [getController, moveThresholdPx],
  );

  const endPress = useCallback(
    (event: LongPressPointerEvent): void => {
      getController().handlePointerEnd(event, setIsPressing, () => onLongPressEndRef.current);
    },
    [getController],
  );

  const handlers = useMemo(
    () => ({
      onPointerDown,
      onPointerMove,
      onPointerUp: endPress,
      onPointerCancel: endPress,
      onPointerLeave: cancelPress,
    }),
    [cancelPress, endPress, onPointerDown, onPointerMove],
  );

  const activeIsPressing = isEnabled && isPressing;

  return useMemo(() => ({ isPressing: activeIsPressing, handlers }), [activeIsPressing, handlers]);
}
