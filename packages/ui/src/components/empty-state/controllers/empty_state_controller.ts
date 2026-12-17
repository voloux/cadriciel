import { PresentationController } from "@voloux/ui/core";

import { EmptyStateModel } from "../models/empty_state_model.js";

import type { EmptyStateOptions } from "../types/empty_state_options.js";
import type { EmptyStateState } from "../types/empty_state_state.js";

export class EmptyStateController extends PresentationController<EmptyStateState, EmptyStateModel> {
  constructor(modelOrOptions?: EmptyStateModel | EmptyStateOptions) {
    super(
      modelOrOptions instanceof EmptyStateModel
        ? modelOrOptions
        : new EmptyStateModel(modelOrOptions),
    );
  }

  syncOptions(options: EmptyStateOptions): void {
    this.model.syncOptions(options);
  }
}
