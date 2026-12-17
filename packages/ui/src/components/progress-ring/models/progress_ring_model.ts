import { PresentationModel } from "@voloux/ui/core";

import type { ProgressRingOptions } from "../types/progress_ring_options.js";
import type { ProgressRingState } from "../types/progress_ring_state.js";

export class ProgressRingModel extends PresentationModel<ProgressRingState> {
  constructor(options?: ProgressRingOptions) {
    super(ProgressRingModel.resolveState(options ?? { indeterminate: false }));
  }

  static resolveState(options: ProgressRingOptions): ProgressRingState {
    const size = Math.max(16, options.size ?? 56);
    const strokeWidth = Math.max(1, options.strokeWidth ?? Math.max(2, Math.round(size / 14)));
    const clampedValue =
      options.value === undefined || !Number.isFinite(options.value)
        ? 0
        : Math.min(100, Math.max(0, options.value));
    const center = size / 2;
    const radius = Math.max(2, (size - strokeWidth) / 2);
    const circumference = 2 * Math.PI * radius;

    return {
      ready: true,
      size,
      strokeWidth,
      center,
      radius,
      circumference,
      clampedValue,
      indeterminate: options.indeterminate,
    };
  }

  syncOptions(options: ProgressRingOptions): void {
    const next = ProgressRingModel.resolveState(options);
    this.syncStateSilent((prev) => {
      if (
        prev.size === next.size &&
        prev.strokeWidth === next.strokeWidth &&
        prev.clampedValue === next.clampedValue &&
        prev.indeterminate === next.indeterminate
      ) {
        return prev;
      }
      return next;
    });
  }
}
