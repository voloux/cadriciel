import { PresentationController } from "@voloux/ui/core";

import { IconModel } from "../models/icon_model.js";

import type { IconOptions } from "../types/icon_options.js";
import type { IconState } from "../types/icon_state.js";

export class IconController extends PresentationController<IconState, IconModel> {
  constructor(modelOrOptions?: IconModel | IconOptions) {
    super(modelOrOptions instanceof IconModel ? modelOrOptions : new IconModel(modelOrOptions));
  }

  syncOptions(options: IconOptions): void {
    this.model.syncOptions(options);
  }
}
