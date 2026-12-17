import { PresentationModel } from "@voloux/ui/core";

import type { SpinnerOptions } from "../types/spinner_options.js";
import type { SpinnerState } from "../types/spinner_state.js";

export class SpinnerModel extends PresentationModel<SpinnerState> {
  constructor(options?: SpinnerOptions) {
    super(SpinnerModel.resolveState(options ?? { variant: "ring", size: "md" }));
  }

  static resolveDimension(size: "sm" | "md" | "lg" | number): number {
    if (typeof size === "number") {
      return Math.max(12, size);
    }
    if (size === "sm") {
      return 16;
    }
    if (size === "lg") {
      return 32;
    }
    return 24;
  }

  static resolveState(options: SpinnerOptions): SpinnerState {
    const dimension = SpinnerModel.resolveDimension(options.size);
    return {
      ready: true,
      variant: options.variant,
      dimension,
      dotSize: Math.max(4, Math.round(dimension / 4)),
    };
  }

  syncOptions(options: SpinnerOptions): void {
    const next = SpinnerModel.resolveState(options);
    this.syncStateSilent((prev) => {
      if (prev.variant === next.variant && prev.dimension === next.dimension) {
        return prev;
      }
      return next;
    });
  }
}
