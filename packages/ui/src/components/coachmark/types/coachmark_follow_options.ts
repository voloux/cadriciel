import type { ViewportSize } from "@voloux/ui/primitives";

import type { CoachmarkStep } from "./coachmark_step.js";

export interface CoachmarkFollowOptions {
  readonly step: CoachmarkStep | undefined;
  readonly stepIndex: number;
  readonly viewport: ViewportSize;
  /** How long the spotlight takes from one target to the next one, 0 without motion. */
  readonly glideMs: number;
}
