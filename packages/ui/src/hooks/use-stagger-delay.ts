import { useMemo } from "react";

interface StaggerDelayOptions {
  readonly stepMs?: number | undefined;
  readonly maxMs?: number | undefined;
  readonly durationScale?: number | undefined;
  readonly reducedMotion?: boolean | undefined;
}

const DEFAULT_STEP_MS = 40;
const DEFAULT_MAX_MS = 320;
const DEFAULT_DURATION_SCALE = 1;

export function useStaggerDelay(index: number, options?: StaggerDelayOptions): string | undefined {
  const stepMs = options?.stepMs ?? DEFAULT_STEP_MS;
  const maxMs = options?.maxMs ?? DEFAULT_MAX_MS;
  const durationScale = options?.durationScale ?? DEFAULT_DURATION_SCALE;
  const reducedMotion = options?.reducedMotion ?? false;

  return useMemo((): string | undefined => {
    if (reducedMotion) {
      return undefined;
    }

    const ms = Math.round(Math.min(maxMs, Math.max(0, index) * stepMs) * durationScale);
    if (ms <= 0) {
      return undefined;
    }

    return `${ms}ms`;
  }, [index, stepMs, maxMs, durationScale, reducedMotion]);
}
