import type { PresentationState } from "@voloux/ui/core";

import type { StepperStatus } from "./stepper_status.js";

export interface StepperState extends PresentationState {
  readonly activeStep: number;
  readonly linear: boolean;
  readonly statuses: readonly StepperStatus[];
}
