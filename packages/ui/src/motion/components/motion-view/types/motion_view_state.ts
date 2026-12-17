import type { ResolvedMotionTiming } from "../../../types/resolved_motion_timing.js";
import type { SpringConfig } from "../../../types/spring_config.js";

export interface MotionViewState {
  readonly hasEntered: boolean;
  readonly shouldAnimateInitial: boolean;
  readonly timing: ResolvedMotionTiming;
  readonly resolvedSpring: SpringConfig;
  readonly resolvedDurationScale: number | undefined;
}
