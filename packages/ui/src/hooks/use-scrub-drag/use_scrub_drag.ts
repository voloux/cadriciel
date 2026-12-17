import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useVolouxConfig } from "@voloux/ui/surface";

import { ScrubDragController } from "../../shared/controllers/scrub_drag_controller.js";
import { useTactileFeedback } from "../use-tactile-feedback/index.js";

import type { ScrubDragOptions } from "../../shared/types/scrub_drag_options.js";
import type { ScrubDragResult } from "../../shared/types/scrub_drag_result.js";
import type { ScrubPointerEvent } from "../../shared/types/scrub_pointer_event.js";

export function useScrubDrag(options: ScrubDragOptions): ScrubDragResult {
  const config = useVolouxConfig();
  const tactile = useTactileFeedback();

  const scrubbingConfig = config.interaction.scrubbing;
  const isEnabled = scrubbingConfig.enabled && (options.enabled ?? true);
  const axis = options.axis ?? "horizontal";
  const step =
    options.step !== undefined && options.step > 0
      ? options.step
      : ScrubDragController.DEFAULT_STEP;
  const pixelsPerStep = Math.max(
    1,
    options.pixelsPerStep ?? ScrubDragController.DEFAULT_PIXELS_PER_STEP,
  );

  const [isScrubbing, setIsScrubbing] = useState(false);

  const controllerRef = useRef<ScrubDragController | null>(null);
  const onValueChangeRef = useRef(options.onValueChange);

  const getController = useCallback((): ScrubDragController => {
    controllerRef.current ??= new ScrubDragController();
    return controllerRef.current;
  }, []);

  useEffect(() => {
    onValueChangeRef.current = options.onValueChange;
  }, [options.onValueChange]);

  useEffect(
    () => (): void => {
      controllerRef.current?.dispose();
    },
    [],
  );

  const stopHoldRepeat = useCallback((): void => {
    controllerRef.current?.stopHoldRepeat();
  }, []);

  const startHoldRepeat = useCallback(
    (stepFn: () => void): void => {
      getController().startHoldRepeat(stepFn, {
        enabled: isEnabled,
        holdRepeatDelayMs: scrubbingConfig.holdRepeatDelayMs,
        holdRepeatIntervalMs: scrubbingConfig.holdRepeatIntervalMs,
      });
    },
    [
      getController,
      isEnabled,
      scrubbingConfig.holdRepeatDelayMs,
      scrubbingConfig.holdRepeatIntervalMs,
    ],
  );

  const onPointerDown = useCallback(
    (event: ScrubPointerEvent): void => {
      getController().handlePointerDown(event, {
        enabled: isEnabled,
        axis,
        value: options.value,
        min: options.min,
        max: options.max,
        onScrubbingChange: setIsScrubbing,
      });
    },
    [axis, getController, isEnabled, options.max, options.min, options.value],
  );

  const onPointerMove = useCallback(
    (event: ScrubPointerEvent): void => {
      getController().handlePointerMove(event, {
        enabled: isEnabled,
        axis,
        min: options.min,
        max: options.max,
        step,
        pixelsPerStep,
        sensitivity: scrubbingConfig.sensitivity,
        coarseMultiplier: scrubbingConfig.coarseMultiplier,
        fineMultiplier: scrubbingConfig.fineMultiplier,
        onHaptic: (hapticEvent) => {
          tactile.trigger(hapticEvent);
        },
        onValueChange: (nextValue) => {
          onValueChangeRef.current(nextValue);
        },
      });
    },
    [
      axis,
      getController,
      isEnabled,
      options.max,
      options.min,
      pixelsPerStep,
      scrubbingConfig.coarseMultiplier,
      scrubbingConfig.fineMultiplier,
      scrubbingConfig.sensitivity,
      step,
      tactile,
    ],
  );

  const endScrub = useCallback(
    (event: ScrubPointerEvent): void => {
      getController().handlePointerEnd(event, setIsScrubbing);
    },
    [getController],
  );

  const handlers = useMemo(
    () => ({
      onPointerDown,
      onPointerMove,
      onPointerUp: endScrub,
      onPointerCancel: endScrub,
      onLostPointerCapture: endScrub,
    }),
    [endScrub, onPointerDown, onPointerMove],
  );

  const activeIsScrubbing = isEnabled && isScrubbing;

  return useMemo(
    () => ({ isScrubbing: activeIsScrubbing, handlers, startHoldRepeat, stopHoldRepeat }),
    [activeIsScrubbing, handlers, startHoldRepeat, stopHoldRepeat],
  );
}
