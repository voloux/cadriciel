import type { MotionTier } from "./motion_tier.js";
import type { SpringConfig } from "./spring_config.js";

export interface MotionTimingOptions {
  readonly spring?: SpringConfig | undefined;
  readonly tier?: MotionTier | undefined;
  readonly durationScale?: number | undefined;
  readonly reducedMotion?: "system" | "fade" | "instant" | undefined;
  readonly systemReducedMotion?: boolean | undefined;
}
