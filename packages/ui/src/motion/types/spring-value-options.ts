import type { MotionTier } from "./motion-tier.js";
import type { SpringConfig } from "./spring-config.js";

export interface SpringValueOptions {
  readonly target: number;
  readonly initialValue?: number | undefined;
  readonly initialVelocity?: number | undefined;
  readonly tier?: MotionTier | undefined;
  readonly config?: SpringConfig | undefined;
  readonly immediate?: boolean | undefined;
  readonly onUpdate?: ((value: number, velocity: number) => void) | undefined;
  readonly notifyReactState?: boolean | undefined;
}
