import { PresentationController } from "@voloux/ui/core";

import { AspectRatioModel } from "../models/aspect_ratio_model.js";

import type { AspectRatioOptions } from "../types/aspect_ratio_options.js";
import type { AspectRatioState } from "../types/aspect_ratio_state.js";

export class AspectRatioController extends PresentationController<
  AspectRatioState,
  AspectRatioModel
> {
  constructor(modelOrOptions?: AspectRatioModel | AspectRatioOptions) {
    super(
      modelOrOptions instanceof AspectRatioModel
        ? modelOrOptions
        : new AspectRatioModel(modelOrOptions),
    );
  }

  syncOptions(options: AspectRatioOptions): void {
    this.model.syncOptions(options);
  }
}
