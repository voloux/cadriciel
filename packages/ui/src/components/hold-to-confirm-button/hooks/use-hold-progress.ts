import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { HapticEvent } from "@voloux/ui/motion";

import type { HoldProgressOptions } from "../types/hold-progress-options.js";
import type { HoldProgressState } from "../types/hold-progress-state.js";

const TICK_INTERVAL_MS = 16;

const MILESTONES: ReadonlyArray<{ readonly threshold: number; readonly event: HapticEvent }> = [
  { threshold: 0.25, event: "selection" },
  { threshold: 0.5, event: "impactLight" },
  { threshold: 0.75, event: "impactMedium" },
];

function getRaf(): ((callback: () => void) => number) | undefined {
  if (
    "requestAnimationFrame" in globalThis &&
    typeof globalThis.requestAnimationFrame === "function"
  ) {
    return globalThis.requestAnimationFrame.bind(globalThis);
  }
  return undefined;
}

function getCancelRaf(): ((id: number) => void) | undefined {
  if (
    "cancelAnimationFrame" in globalThis &&
    typeof globalThis.cancelAnimationFrame === "function"
  ) {
    return globalThis.cancelAnimationFrame.bind(globalThis);
  }
  return undefined;
}

export function useHoldProgress(options: HoldProgressOptions): HoldProgressState {
  const { durationMs, disabled, haptics, onConfirm, onCancel, onProgressChange } = options;

  const [holding, setHolding] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [progress, setProgress] = useState(0);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const frameRef = useRef<number | null>(null);
  const startedAtRef = useRef<number>(0);
  const holdingRef = useRef<boolean>(false);
  const milestoneIndexRef = useRef<number>(0);
  // The hold outlives the render that started it, so the tick must read the latest
  // callbacks instead of the ones captured when the hold began.
  const latestRef = useRef({ haptics, onConfirm, onCancel, onProgressChange });

  useEffect(() => {
    latestRef.current = { haptics, onConfirm, onCancel, onProgressChange };
  }, [haptics, onConfirm, onCancel, onProgressChange]);

  const clearTimer = useCallback((): void => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (frameRef.current !== null) {
      const cancelRaf = getCancelRaf();
      if (cancelRaf !== undefined) {
        cancelRaf(frameRef.current);
      }
      frameRef.current = null;
    }
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  const cancelHold = useCallback((): void => {
    clearTimer();
    if (!holdingRef.current) {
      return;
    }
    holdingRef.current = false;
    milestoneIndexRef.current = 0;
    setHolding(false);
    setProgress(0);
    latestRef.current.onProgressChange?.(0);
    latestRef.current.onCancel?.();
  }, [clearTimer]);

  useEffect(() => {
    if (disabled) {
      cancelHold();
    }
  }, [disabled, cancelHold]);

  const startHold = useCallback((): void => {
    if (disabled || holdingRef.current) {
      return;
    }

    const effectiveDuration = Math.max(16, durationMs);
    holdingRef.current = true;
    milestoneIndexRef.current = 0;
    startedAtRef.current = Date.now();
    setConfirmed(false);
    setHolding(true);
    setProgress(0);

    clearTimer();

    const step = (): boolean => {
      if (!holdingRef.current) {
        clearTimer();
        return false;
      }

      const elapsed = Date.now() - startedAtRef.current;
      const ratio = Math.min(1, elapsed / effectiveDuration);
      setProgress(ratio);
      latestRef.current.onProgressChange?.(ratio);

      while (milestoneIndexRef.current < MILESTONES.length) {
        const milestone = MILESTONES[milestoneIndexRef.current];
        if (milestone !== undefined && ratio >= milestone.threshold) {
          latestRef.current.haptics.trigger(milestone.event);
          milestoneIndexRef.current += 1;
        } else {
          break;
        }
      }

      if (ratio >= 1) {
        clearTimer();
        holdingRef.current = false;
        setHolding(false);
        setConfirmed(true);
        latestRef.current.haptics.trigger("success");
        latestRef.current.onConfirm();
        return false;
      }

      return true;
    };

    const raf = getRaf();
    if (raf !== undefined) {
      const tickFrame = (): void => {
        frameRef.current = null;
        if (step()) {
          frameRef.current = raf(tickFrame);
        }
      };
      frameRef.current = raf(tickFrame);
      return;
    }

    timerRef.current = setInterval(() => {
      step();
    }, TICK_INTERVAL_MS);
  }, [disabled, durationMs, clearTimer]);

  return useMemo(
    () => ({ holding, confirmed, progress, startHold, cancelHold }),
    [holding, confirmed, progress, startHold, cancelHold],
  );
}
