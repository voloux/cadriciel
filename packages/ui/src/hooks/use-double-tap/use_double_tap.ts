import { useCallback, useEffect, useMemo, useRef } from "react";

import { useVolouxConfig } from "@voloux/ui/surface";

import { DoubleTapController } from "../../shared/controllers/double_tap_controller.js";

import type { DoubleTapEvent } from "../../shared/types/double_tap_event.js";
import type { DoubleTapOptions } from "../../shared/types/double_tap_options.js";
import type { DoubleTapResult } from "../../shared/types/double_tap_result.js";

export function useDoubleTap(options: DoubleTapOptions): DoubleTapResult {
  const config = useVolouxConfig();

  const gesturesConfig = config.interaction.gestures;
  const isEnabled = gesturesConfig.enabled && (options.enabled ?? true);
  const windowMs = Math.max(0, options.windowMs ?? gesturesConfig.doubleTapWindowMs);

  const controllerRef = useRef<DoubleTapController | null>(null);
  const onDoubleTapRef = useRef(options.onDoubleTap);
  const onSingleTapRef = useRef(options.onSingleTap);

  const getController = useCallback((): DoubleTapController => {
    controllerRef.current ??= new DoubleTapController();
    return controllerRef.current;
  }, []);

  useEffect(() => {
    onDoubleTapRef.current = options.onDoubleTap;
    onSingleTapRef.current = options.onSingleTap;
  }, [options.onDoubleTap, options.onSingleTap]);

  useEffect(
    () => (): void => {
      controllerRef.current?.dispose();
    },
    [],
  );

  const handleTap = useCallback(
    (event: DoubleTapEvent): void => {
      getController().handleTap(event, {
        enabled: isEnabled,
        windowMs,
        onDoubleTap: (zone, point) => {
          onDoubleTapRef.current(zone, point);
        },
        getOnSingleTap: () => onSingleTapRef.current,
      });
    },
    [getController, isEnabled, windowMs],
  );

  return useMemo(() => ({ handleTap }), [handleTap]);
}
