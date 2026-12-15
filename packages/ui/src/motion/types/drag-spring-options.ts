import type { MotionTier } from "./motion-tier.js";
import type { SpringConfig } from "./spring-config.js";

export interface DragSpringOptions {
  readonly tier?: MotionTier | undefined;
  readonly config?: SpringConfig | undefined;
  readonly onUpdate: (value: number, velocity: number) => void;
  readonly onSettle?: (() => void) | undefined;
  readonly velocitySmoothing?: number | undefined;
}
