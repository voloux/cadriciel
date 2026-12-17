import type { StepperStatus } from "./stepper_status.js";

export interface StepperItem {
  readonly id: string;
  readonly label: string;
  readonly description?: string | undefined;
  readonly status?: StepperStatus | undefined;
  readonly disabled?: boolean | undefined;
  readonly optional?: boolean | undefined;
}
