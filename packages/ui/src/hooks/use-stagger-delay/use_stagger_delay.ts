import { useMemo } from "react";

import { StaggerDelayController } from "../../shared/controllers/stagger_delay_controller.js";

import type { StaggerDelayOptions } from "../../shared/types/stagger_delay_options.js";

export function useStaggerDelay(index: number, options?: StaggerDelayOptions): string | undefined {
  const stepMs = options?.stepMs;
  const maxMs = options?.maxMs;
  const durationScale = options?.durationScale;
  const reducedMotion = options?.reducedMotion;

  return useMemo(
    (): string | undefined =>
      StaggerDelayController.resolve(index, { stepMs, maxMs, durationScale, reducedMotion }),
    [index, stepMs, maxMs, durationScale, reducedMotion],
  );
}
