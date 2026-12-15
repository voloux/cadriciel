import type { ReactNode } from "react";

import type { MotionTier } from "./motion-tier.js";
import type { SpringConfig } from "./spring-config.js";

export interface MotionViewProps {
  readonly children?: ReactNode | undefined;
  readonly tier?: MotionTier | undefined;
  readonly spring?: SpringConfig | undefined;
  readonly durationScale?: number | undefined;
  readonly reducedMotion?: "system" | "fade" | "instant" | undefined;
  readonly scale?: number | undefined;
  readonly scaleX?: number | undefined;
  readonly scaleY?: number | undefined;
  readonly rotate?: number | undefined;
  readonly delayMs?: number | undefined;
  readonly opacity?: number | undefined;
  readonly translateX?: number | undefined;
  readonly translateY?: number | undefined;
  readonly initial?:
    | {
        readonly opacity?: number | undefined;
        readonly scale?: number | undefined;
        readonly translateX?: number | undefined;
        readonly translateY?: number | undefined;
        readonly rotate?: number | undefined;
      }
    | undefined;
  readonly className?: string | undefined;
  readonly testID?: string | undefined;
  readonly style?: Readonly<Record<string, unknown>> | undefined;
}
