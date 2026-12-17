import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { StepperItem } from "./stepper_item.js";

export interface StepperProps {
  readonly ref?: Ref<unknown> | undefined;
  readonly steps: readonly StepperItem[];
  readonly activeStep: number;
  readonly orientation?: "horizontal" | "vertical" | undefined;
  readonly linear?: boolean | undefined;
  readonly onStepClick?: ((index: number, step: StepperItem) => void) | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
