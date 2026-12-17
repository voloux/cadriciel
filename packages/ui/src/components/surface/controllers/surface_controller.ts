import { PresentationController } from "@voloux/ui/core";

import { SurfaceModel } from "../models/surface_model.js";

import type { SurfaceOptions } from "../types/surface_options.js";
import type { SurfaceState } from "../types/surface_state.js";

export class SurfaceController extends PresentationController<SurfaceState, SurfaceModel> {
  constructor(modelOrOptions?: SurfaceModel | SurfaceOptions) {
    super(
      modelOrOptions instanceof SurfaceModel ? modelOrOptions : new SurfaceModel(modelOrOptions),
    );
  }

  syncOptions(options: SurfaceOptions): void {
    this.model.syncOptions(options);
  }
}
