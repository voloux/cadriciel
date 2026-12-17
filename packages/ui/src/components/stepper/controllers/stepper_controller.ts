import { PresentationController } from "@voloux/ui/core";

import { StepperModel } from "../models/stepper_model.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { StepperItem } from "../types/stepper_item.js";
import type { StepperModelOptions } from "../types/stepper_model_options.js";
import type { StepperState } from "../types/stepper_state.js";

export class StepperController extends PresentationController<StepperState, StepperModel> {
  constructor(modelOrOptions: StepperModel | StepperModelOptions) {
    super(
      modelOrOptions instanceof StepperModel ? modelOrOptions : new StepperModel(modelOrOptions),
    );
  }

  syncOptions(options: StepperModelOptions): void {
    this.model.syncOptions(options);
  }

  handleStepPress(
    index: number,
    step: StepperItem,
    callbacks?: {
      readonly onStepClick?: ((index: number, step: StepperItem) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): boolean {
    if (callbacks?.onStepClick === undefined) {
      return false;
    }
    if (!this.model.canSelectStep(index, step)) {
      return false;
    }
    callbacks.onHaptic?.("selection");
    callbacks.onStepClick(index, step);
    return true;
  }
}
