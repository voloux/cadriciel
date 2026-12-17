import type { StepperItem } from "./stepper_item.js";

export interface StepperModelOptions {
  readonly steps: readonly StepperItem[];
  readonly activeStep: number;
  readonly linear?: boolean | undefined;
}
