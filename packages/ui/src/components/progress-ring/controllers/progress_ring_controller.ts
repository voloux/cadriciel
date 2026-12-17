import { PresentationController } from "@voloux/ui/core";

import { ProgressRingModel } from "../models/progress_ring_model.js";

import type { ProgressRingOptions } from "../types/progress_ring_options.js";
import type { ProgressRingState } from "../types/progress_ring_state.js";

export class ProgressRingController extends PresentationController<
  ProgressRingState,
  ProgressRingModel
> {
  constructor(modelOrOptions?: ProgressRingModel | ProgressRingOptions) {
    super(
      modelOrOptions instanceof ProgressRingModel
        ? modelOrOptions
        : new ProgressRingModel(modelOrOptions),
    );
  }

  syncOptions(options: ProgressRingOptions): void {
    this.model.syncOptions(options);
  }
}
