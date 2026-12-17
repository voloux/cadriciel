import { PresentationController } from "@voloux/ui/core";

import { GridModel } from "../models/grid_model.js";

import type { GridOptions } from "../types/grid_options.js";
import type { GridState } from "../types/grid_state.js";

export class GridController extends PresentationController<GridState, GridModel> {
  constructor(modelOrOptions?: GridModel | GridOptions) {
    super(modelOrOptions instanceof GridModel ? modelOrOptions : new GridModel(modelOrOptions));
  }

  syncOptions(options: GridOptions): void {
    this.model.syncOptions(options);
  }
}
