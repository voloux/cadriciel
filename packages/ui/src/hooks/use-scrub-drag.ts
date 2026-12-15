import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useVolouxConfig } from "@voloux/ui/surface";

import { safeReleasePointerCapture } from "../utils/safe-release-pointer-capture.js";
import { safeSetPointerCapture } from "../utils/safe-set-pointer-capture.js";
import { useTactileFeedback } from "./use-tactile-feedback.js";

interface ScrubPointerEvent {
  readonly pointerId?: number | undefined;
  readonly clientX: number;
  readonly clientY: number;
  readonly shiftKey?: boolean | undefined;
  readonly altKey?: boolean | undefined;
  readonly currentTarget?: unknown;
}

interface ScrubDragOptions {
  readonly axis?: "horizontal" | "vertical" | undefined;
  readonly value: number;
  readonly min?: number | undefined;
  readonly max?: number | undefined;
  readonly step?: number | undefined;
  readonly pixelsPerStep?: number | undefined;
  readonly enabled?: boolean | undefined;
  readonly onValueChange: (nextValue: number) => void;
}

interface ScrubSession {
  readonly pointerId: number;
  lastCoord: number;
  stepRemainder: number;
  currentValue: number;
  atBoundary: boolean;
}

const DEFAULT_STEP = 1;
const DEFAULT_PIXELS_PER_STEP = 8;

function clampNumeric(
  value: number,
  min: number | undefined,
  max: number | undefined,
): { readonly clamped: number; readonly hitBoundary: boolean } {
  let clamped = value;
  let hitBoundary = false;

  if (min !== undefined && clamped <= min) {
    clamped = min;
    hitBoundary = true;
  }
  if (max !== undefined && clamped >= max) {
    clamped = max;
    hitBoundary = true;
  }

  return { clamped, hitBoundary };
}

function roundDecimalDrift(value: number): number {
  return Number(value.toFixed(10));
}

export function useScrubDrag(options: ScrubDragOptions): {
  readonly isScrubbing: boolean;
  readonly handlers: {
    readonly onPointerDown: (event: ScrubPointerEvent) => void;
    readonly onPointerMove: (event: ScrubPointerEvent) => void;
    readonly onPointerUp: (event: ScrubPointerEvent) => void;
    readonly onPointerCancel: (event: ScrubPointerEvent) => void;
    readonly onLostPointerCapture: (event: ScrubPointerEvent) => void;
  };
  readonly startHoldRepeat: (stepFn: () => void) => void;
  readonly stopHoldRepeat: () => void;
} {
  const config = useVolouxConfig();
  const tactile = useTactileFeedback();

  const scrubbingConfig = config.interaction.scrubbing;
  const isEnabled = scrubbingConfig.enabled && (options.enabled ?? true);
  const axis = options.axis ?? "horizontal";
  const step = options.step !== undefined && options.step > 0 ? options.step : DEFAULT_STEP;
  const pixelsPerStep = Math.max(1, options.pixelsPerStep ?? DEFAULT_PIXELS_PER_STEP);

  const [isScrubbing, setIsScrubbing] = useState(false);

  const sessionRef = useRef<ScrubSession | null>(null);
  const holdDelayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const onValueChangeRef = useRef(options.onValueChange);

  useEffect(() => {
    onValueChangeRef.current = options.onValueChange;
  }, [options.onValueChange]);

  const stopHoldRepeat = useCallback((): void => {
    if (holdDelayTimerRef.current !== null) {
      clearTimeout(holdDelayTimerRef.current);
      holdDelayTimerRef.current = null;
    }
    if (holdIntervalRef.current !== null) {
      clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
  }, []);

  useEffect(
    () => (): void => {
      stopHoldRepeat();
    },
    [stopHoldRepeat],
  );

  const startHoldRepeat = useCallback(
    (stepFn: () => void): void => {
      stopHoldRepeat();
      if (!isEnabled) {
        return;
      }

      stepFn();
      const delayMs = Math.max(0, scrubbingConfig.holdRepeatDelayMs);
      const intervalMs = Math.max(1, scrubbingConfig.holdRepeatIntervalMs);

      holdDelayTimerRef.current = setTimeout(() => {
        holdDelayTimerRef.current = null;
        holdIntervalRef.current = setInterval(() => {
          stepFn();
        }, intervalMs);
      }, delayMs);
    },
    [
      isEnabled,
      scrubbingConfig.holdRepeatDelayMs,
      scrubbingConfig.holdRepeatIntervalMs,
      stopHoldRepeat,
    ],
  );

  const onPointerDown = useCallback(
    (event: ScrubPointerEvent): void => {
      if (!isEnabled) {
        return;
      }

      const startCoord = axis === "vertical" ? event.clientY : event.clientX;
      const initialBoundary =
        (options.min !== undefined && options.value <= options.min) ||
        (options.max !== undefined && options.value >= options.max);

      sessionRef.current = {
        pointerId: event.pointerId ?? 0,
        lastCoord: startCoord,
        stepRemainder: 0,
        currentValue: options.value,
        atBoundary: initialBoundary,
      };
      safeSetPointerCapture(event.currentTarget, event.pointerId ?? 0);
      setIsScrubbing(true);
    },
    [axis, isEnabled, options.max, options.min, options.value],
  );

  const onPointerMove = useCallback(
    (event: ScrubPointerEvent): void => {
      const session = sessionRef.current;
      if (!isEnabled || session === null || session.pointerId !== (event.pointerId ?? 0)) {
        return;
      }

      const currentCoord = axis === "vertical" ? event.clientY : event.clientX;
      const deltaPx =
        axis === "vertical" ? session.lastCoord - currentCoord : currentCoord - session.lastCoord;
      session.lastCoord = currentCoord;

      let modifierMultiplier = 1;
      if (event.shiftKey === true) {
        modifierMultiplier = scrubbingConfig.coarseMultiplier;
      } else if (event.altKey === true) {
        modifierMultiplier = scrubbingConfig.fineMultiplier;
      }

      const stepDelta =
        (deltaPx * scrubbingConfig.sensitivity * modifierMultiplier) / pixelsPerStep;
      session.stepRemainder += stepDelta;

      const wholeSteps = Math.trunc(session.stepRemainder);
      if (wholeSteps === 0) {
        return;
      }

      session.stepRemainder -= wholeSteps;
      const rawNext = roundDecimalDrift(session.currentValue + wholeSteps * step);
      const { clamped, hitBoundary } = clampNumeric(rawNext, options.min, options.max);

      if (hitBoundary && !session.atBoundary) {
        session.atBoundary = true;
        tactile.trigger("boundary");
      } else if (!hitBoundary) {
        session.atBoundary = false;
      }

      if (clamped !== session.currentValue) {
        session.currentValue = clamped;
        tactile.trigger("selection");
        onValueChangeRef.current(clamped);
      }
    },
    [
      axis,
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

  const endScrub = useCallback((event: ScrubPointerEvent): void => {
    const session = sessionRef.current;
    if (session === null || session.pointerId !== (event.pointerId ?? 0)) {
      return;
    }

    sessionRef.current = null;
    safeReleasePointerCapture(event.currentTarget, event.pointerId ?? 0);
    setIsScrubbing(false);
  }, []);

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
