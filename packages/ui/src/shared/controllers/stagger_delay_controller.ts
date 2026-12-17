import type { StaggerDelayOptions } from "../types/stagger_delay_options.js";

export class StaggerDelayController {
  static readonly DEFAULT_STEP_MS = 40;
  static readonly DEFAULT_MAX_MS = 320;
  static readonly DEFAULT_DURATION_SCALE = 1;

  static resolve(index: number, options?: StaggerDelayOptions): string | undefined {
    const reducedMotion = options?.reducedMotion ?? false;
    if (reducedMotion) {
      return undefined;
    }

    const stepMs = options?.stepMs ?? StaggerDelayController.DEFAULT_STEP_MS;
    const maxMs = options?.maxMs ?? StaggerDelayController.DEFAULT_MAX_MS;
    const durationScale = options?.durationScale ?? StaggerDelayController.DEFAULT_DURATION_SCALE;

    const ms = Math.round(Math.min(maxMs, Math.max(0, index) * stepMs) * durationScale);
    if (ms <= 0) {
      return undefined;
    }

    return `${ms}ms`;
  }

  resolve(index: number, options?: StaggerDelayOptions): string | undefined {
    return StaggerDelayController.resolve(index, options);
  }
}
