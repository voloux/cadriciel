import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { StepperStatus } from "./stepper_status.js";

export interface StepperBadgeGraphicProps {
  readonly status: StepperStatus;
  readonly index: number;
  readonly fontFamily: string;
  readonly fontSize: number;
  readonly fontWeight: NonNullable<PrimitiveStyle["fontWeight"]>;
  readonly checkStrokeColor: string;
  readonly isMotionReduced: boolean;
}
