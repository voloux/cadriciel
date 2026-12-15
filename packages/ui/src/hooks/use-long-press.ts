import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useVolouxConfig } from "@voloux/ui/surface";

import { useTactileFeedback } from "./use-tactile-feedback.js";

interface LongPressPoint {
  readonly clientX: number;
  readonly clientY: number;
}

interface LongPressPointerEvent {
  readonly pointerId?: number | undefined;
  readonly pointerType?: string | undefined;
  readonly clientX: number;
  readonly clientY: number;
}

interface LongPressOptions {
  readonly enabled?: boolean | undefined;
  readonly delayMs?: number | undefined;
  readonly touchOnly?: boolean | undefined;
  readonly moveThresholdPx?: number | undefined;
  readonly onLongPress: (point: LongPressPoint) => void;
  readonly onLongPressStart?: (() => void) | undefined;
  readonly onLongPressEnd?: ((completed: boolean) => void) | undefined;
}

interface LongPressSession {
  readonly pointerId: number | undefined;
  readonly startX: number;
  readonly startY: number;
}

const DEFAULT_MOVE_THRESHOLD_PX = 8;

export function useLongPress(options: LongPressOptions): {
  readonly isPressing: boolean;
  readonly handlers: {
    readonly onPointerDown: (event: LongPressPointerEvent) => void;
    readonly onPointerMove: (event: LongPressPointerEvent) => void;
    readonly onPointerUp: (event: LongPressPointerEvent) => void;
    readonly onPointerCancel: (event: LongPressPointerEvent) => void;
    readonly onPointerLeave: () => void;
  };
} {
  const config = useVolouxConfig();
  const tactile = useTactileFeedback();

  const gesturesConfig = config.interaction.gestures;
  const isEnabled = gesturesConfig.enabled && (options.enabled ?? true);
  const delayMs = Math.max(0, options.delayMs ?? gesturesConfig.longPressDelayMs);
  const touchOnly = options.touchOnly === true;
  const moveThresholdPx = Math.max(0, options.moveThresholdPx ?? DEFAULT_MOVE_THRESHOLD_PX);

  const [isPressing, setIsPressing] = useState(false);

  const sessionRef = useRef<LongPressSession | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onLongPressRef = useRef(options.onLongPress);
  const onLongPressStartRef = useRef(options.onLongPressStart);
  const onLongPressEndRef = useRef(options.onLongPressEnd);

  useEffect(() => {
    onLongPressRef.current = options.onLongPress;
    onLongPressStartRef.current = options.onLongPressStart;
    onLongPressEndRef.current = options.onLongPressEnd;
  }, [options.onLongPress, options.onLongPressEnd, options.onLongPressStart]);

  const clearTimer = useCallback((): void => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(
    () => (): void => {
      clearTimer();
    },
    [clearTimer],
  );

  const cancelPress = useCallback((): void => {
    if (sessionRef.current === null) {
      return;
    }
    clearTimer();
    sessionRef.current = null;
    setIsPressing(false);
    onLongPressEndRef.current?.(false);
  }, [clearTimer]);

  const onPointerDown = useCallback(
    (event: LongPressPointerEvent): void => {
      if (!isEnabled) {
        return;
      }
      if (touchOnly && event.pointerType !== "touch") {
        return;
      }

      clearTimer();
      sessionRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
      };
      setIsPressing(true);
      onLongPressStartRef.current?.();

      const point: LongPressPoint = { clientX: event.clientX, clientY: event.clientY };
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        sessionRef.current = null;
        setIsPressing(false);
        tactile.trigger("impactMedium");
        onLongPressRef.current(point);
        onLongPressEndRef.current?.(true);
      }, delayMs);
    },
    [clearTimer, delayMs, isEnabled, tactile, touchOnly],
  );

  const onPointerMove = useCallback(
    (event: LongPressPointerEvent): void => {
      const session = sessionRef.current;
      if (session === null) {
        return;
      }
      if (session.pointerId !== undefined && event.pointerId !== session.pointerId) {
        return;
      }

      const distance = Math.hypot(event.clientX - session.startX, event.clientY - session.startY);
      if (distance > moveThresholdPx) {
        cancelPress();
      }
    },
    [cancelPress, moveThresholdPx],
  );

  const endPress = useCallback(
    (event: LongPressPointerEvent): void => {
      const session = sessionRef.current;
      if (session === null) {
        return;
      }
      if (session.pointerId !== undefined && event.pointerId !== session.pointerId) {
        return;
      }
      cancelPress();
    },
    [cancelPress],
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
