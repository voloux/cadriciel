import { useCallback, useEffect, useMemo, useRef } from "react";

import { useVolouxConfig } from "@voloux/ui/surface";

type DoubleTapZone = "left" | "center" | "right";

interface DoubleTapPoint {
  readonly clientX: number;
  readonly clientY: number;
}

interface DoubleTapEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly currentTarget?:
    | { readonly getBoundingClientRect?: () => { readonly left: number; readonly width: number } }
    | undefined;
}

interface DoubleTapOptions {
  readonly enabled?: boolean | undefined;
  readonly windowMs?: number | undefined;
  readonly onDoubleTap: (zone: DoubleTapZone, point: DoubleTapPoint) => void;
  readonly onSingleTap?: ((point: DoubleTapPoint) => void) | undefined;
}

function resolveTapZone(event: DoubleTapEvent): DoubleTapZone {
  const rect = event.currentTarget?.getBoundingClientRect?.();
  if (rect === undefined || rect.width <= 0) {
    return "center";
  }

  const ratio = (event.clientX - rect.left) / rect.width;
  if (ratio < 1 / 3) {
    return "left";
  }
  if (ratio > 2 / 3) {
    return "right";
  }
  return "center";
}

export function useDoubleTap(options: DoubleTapOptions): {
  readonly handleTap: (event: DoubleTapEvent) => void;
} {
  const config = useVolouxConfig();

  const gesturesConfig = config.interaction.gestures;
  const isEnabled = gesturesConfig.enabled && (options.enabled ?? true);
  const windowMs = Math.max(0, options.windowMs ?? gesturesConfig.doubleTapWindowMs);

  const lastTapTimeRef = useRef<number | null>(null);
  const singleTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onDoubleTapRef = useRef(options.onDoubleTap);
  const onSingleTapRef = useRef(options.onSingleTap);

  useEffect(() => {
    onDoubleTapRef.current = options.onDoubleTap;
    onSingleTapRef.current = options.onSingleTap;
  }, [options.onDoubleTap, options.onSingleTap]);

  const clearSingleTapTimer = useCallback((): void => {
    if (singleTapTimerRef.current !== null) {
      clearTimeout(singleTapTimerRef.current);
      singleTapTimerRef.current = null;
    }
  }, []);

  useEffect(
    () => (): void => {
      clearSingleTapTimer();
    },
    [clearSingleTapTimer],
  );

  const handleTap = useCallback(
    (event: DoubleTapEvent): void => {
      if (!isEnabled) {
        return;
      }

      const nowMs = Date.now();
      const point: DoubleTapPoint = { clientX: event.clientX, clientY: event.clientY };

      if (lastTapTimeRef.current !== null && nowMs - lastTapTimeRef.current <= windowMs) {
        clearSingleTapTimer();
        lastTapTimeRef.current = null;
        onDoubleTapRef.current(resolveTapZone(event), point);
        return;
      }

      lastTapTimeRef.current = nowMs;
      clearSingleTapTimer();

      if (onSingleTapRef.current !== undefined) {
        singleTapTimerRef.current = setTimeout(() => {
          singleTapTimerRef.current = null;
          lastTapTimeRef.current = null;
          onSingleTapRef.current?.(point);
        }, windowMs);
      }
    },
    [clearSingleTapTimer, isEnabled, windowMs],
  );

  return useMemo(() => ({ handleTap }), [handleTap]);
}
