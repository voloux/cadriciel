import type { MotionTier } from "./motion-tier.js";
import type { SpringConfig } from "./spring-config.js";

export interface MotionConfigContextValue {
  readonly profile?: "snappy" | "fluid" | "playful" | "calm" | "instant" | undefined;
  readonly durationScale?: number | undefined;
  readonly reducedMotion?: "system" | "fade" | "instant" | undefined;
  readonly springs?: Readonly<Partial<Record<MotionTier, SpringConfig>>> | undefined;
  readonly easing?:
    | {
        readonly enter: readonly [number, number, number, number];
        readonly exit: readonly [number, number, number, number];
        readonly standard: readonly [number, number, number, number];
      }
    | undefined;
  readonly layoutTransitions?: boolean | undefined;
  readonly systemReducedMotion?: boolean | undefined;
}
