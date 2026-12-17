import { PresentationModel } from "@voloux/ui/core";

import type { GridOptions } from "../types/grid_options.js";
import type { GridState } from "../types/grid_state.js";

export class GridModel extends PresentationModel<GridState> {
  constructor(options?: GridOptions) {
    super(
      GridModel.resolveState(
        options ?? { systemReducedMotion: false, configReducedMotion: "system", durationScale: 1 },
      ),
    );
  }

  static resolveState(options: GridOptions): GridState {
    const reducedMotion =
      options.systemReducedMotion ||
      options.configReducedMotion === "instant" ||
      options.durationScale <= 0;
    return { ready: true, reducedMotion };
  }

  syncOptions(options: GridOptions): void {
    const next = GridModel.resolveState(options);
    this.syncStateSilent((prev) => {
      if (prev.ready === next.ready && prev.reducedMotion === next.reducedMotion) {
        return prev;
      }
      return next;
    });
  }
}
