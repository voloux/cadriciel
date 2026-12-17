import { PresentationController } from "@voloux/ui/core";

import { DividerModel } from "../models/divider_model.js";

import type { DividerOptions } from "../types/divider_options.js";
import type { DividerState } from "../types/divider_state.js";

export class DividerController extends PresentationController<DividerState, DividerModel> {
  constructor(modelOrOptions?: DividerModel | DividerOptions) {
    super(
      modelOrOptions instanceof DividerModel ? modelOrOptions : new DividerModel(modelOrOptions),
    );
  }

  syncOptions(options: DividerOptions): void {
    this.model.syncOptions(options);
  }
}
