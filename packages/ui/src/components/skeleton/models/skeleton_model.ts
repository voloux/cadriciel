import { PresentationModel } from "@voloux/ui/core";

import type { SkeletonOptions } from "../types/skeleton_options.js";
import type { SkeletonState } from "../types/skeleton_state.js";

export class SkeletonModel extends PresentationModel<SkeletonState> {
  constructor(options?: SkeletonOptions) {
    super(
      SkeletonModel.resolveState(
        options ?? { variant: "rect", lines: 1, loaded: false, ariaHidden: true },
      ),
    );
  }

  static resolveState(options: SkeletonOptions): SkeletonState {
    return {
      ready: true,
      variant: options.variant,
      lineCount: Math.max(1, Math.floor(options.lines ?? 1)),
      loaded: options.loaded,
      isHidden: options.ariaHidden,
    };
  }

  syncOptions(options: SkeletonOptions): void {
    const next = SkeletonModel.resolveState(options);
    this.syncStateSilent((prev) => {
      if (
        prev.variant === next.variant &&
        prev.lineCount === next.lineCount &&
        prev.loaded === next.loaded &&
        prev.isHidden === next.isHidden
      ) {
        return prev;
      }
      return next;
    });
  }
}
