import { PresentationModel } from "@voloux/ui/core";

import { resolveStepStatus } from "../utils/resolve_step_status.js";

import type { StepperItem } from "../types/stepper_item.js";
import type { StepperModelOptions } from "../types/stepper_model_options.js";
import type { StepperState } from "../types/stepper_state.js";

export class StepperModel extends PresentationModel<StepperState> {
  #steps: readonly StepperItem[];

  constructor(options: StepperModelOptions) {
    super({
      ready: true,
      activeStep: options.activeStep,
      linear: options.linear === true,
      statuses: options.steps.map((step, index) =>
        resolveStepStatus(step, index, options.activeStep),
      ),
    });
    this.#steps = options.steps;
  }

  syncOptions(options: StepperModelOptions): void {
    const prev = this.getState();
    const linear = options.linear === true;
    if (
      this.#steps === options.steps &&
      prev.activeStep === options.activeStep &&
      prev.linear === linear
    ) {
      return;
    }
    this.#steps = options.steps;
    const statuses = options.steps.map((step, index) =>
      resolveStepStatus(step, index, options.activeStep),
    );
    this.syncStateSilent((current) => ({
      ...current,
      activeStep: options.activeStep,
      linear,
      statuses,
    }));
  }

  canSelectStep(index: number, step: StepperItem): boolean {
    const state = this.getState();
    return step.disabled !== true && !(state.linear && index > state.activeStep);
  }
}
