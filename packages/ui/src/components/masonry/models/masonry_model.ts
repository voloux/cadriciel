import { PresentationModel } from "@voloux/ui/core";

import type { MasonryOptions } from "../types/masonry_options.js";
import type { MasonryState } from "../types/masonry_state.js";

export class MasonryModel extends PresentationModel<MasonryState> {
  constructor(options?: MasonryOptions) {
    super(
      MasonryModel.resolveState(
        options ?? { systemReducedMotion: false, configReducedMotion: "system", durationScale: 1 },
      ),
    );
  }

  static resolveState(options: MasonryOptions): MasonryState {
    const columnCount = Math.max(1, Math.floor(options.columns ?? 2));
    const reducedMotion =
      options.systemReducedMotion ||
      options.configReducedMotion === "instant" ||
      options.durationScale <= 0;
    return { ready: true, columnCount, reducedMotion };
  }

  syncOptions(options: MasonryOptions): void {
    const next = MasonryModel.resolveState(options);
    this.syncStateSilent((prev) => {
      if (
        prev.ready === next.ready &&
        prev.columnCount === next.columnCount &&
        prev.reducedMotion === next.reducedMotion
      ) {
        return prev;
      }
      return next;
    });
  }
}
