import type { StepperItem } from "../types/stepper_item.js";
import type { StepperStatus } from "../types/stepper_status.js";

export function resolveStepStatus(
  step: StepperItem,
  index: number,
  activeStep: number,
): StepperStatus {
  if (step.status !== undefined) {
    return step.status;
  }
  if (index < activeStep) {
    return "completed";
  }
  if (index === activeStep) {
    return "active";
  }
  return "upcoming";
}
