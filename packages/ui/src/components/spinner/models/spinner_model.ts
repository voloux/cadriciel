import { PresentationModel } from "@voloux/ui/core";
import { TextScaleResolver } from "@voloux/ui/tokens";

import type { SpinnerOptions } from "../types/spinner_options.js";
import type { SpinnerState } from "../types/spinner_state.js";

export class SpinnerModel extends PresentationModel<SpinnerState> {
  static readonly #NAMED_SIZES = { sm: 16, md: 24, lg: 32 } as const;

  constructor(options?: SpinnerOptions) {
    super(SpinnerModel.resolveState(options ?? { variant: "ring", size: "md" }));
  }

  static resolveDimension(size: SpinnerOptions["size"], tokens?: SpinnerOptions["tokens"]): number {
    if (typeof size === "number") {
      return Math.max(12, size);
    }
    const dimension = SpinnerModel.#NAMED_SIZES[size];
    return tokens === undefined ? dimension : TextScaleResolver.resolve(tokens, dimension);
  }

  static resolveState(options: SpinnerOptions): SpinnerState {
    const dimension = SpinnerModel.resolveDimension(options.size, options.tokens);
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
