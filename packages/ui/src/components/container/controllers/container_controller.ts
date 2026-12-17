import { PresentationController } from "@voloux/ui/core";

import { ContainerModel } from "../models/container_model.js";

import type { ContainerOptions } from "../types/container_options.js";
import type { ContainerState } from "../types/container_state.js";

export class ContainerController extends PresentationController<ContainerState, ContainerModel> {
  static readonly HORIZONTAL_SAFE_EDGES: ReadonlyArray<"left" | "right"> = ["left", "right"];

  constructor(modelOrOptions?: ContainerModel | ContainerOptions) {
    super(
      modelOrOptions instanceof ContainerModel
        ? modelOrOptions
        : new ContainerModel(modelOrOptions),
    );
  }

  syncOptions(options: ContainerOptions): void {
    this.model.syncOptions(options);
  }
}
