import type { BoundingRect } from "@voloux/ui/core";

import type { CoachmarkControlId } from "./coachmark_control_id.js";

export interface CoachmarkState {
  readonly uncontrolledStep: number;
  readonly targetRect: BoundingRect | null;
  readonly cardRect: BoundingRect;
  readonly hoveredBtn: CoachmarkControlId | null;
  readonly focusedBtn: CoachmarkControlId | null;
}
