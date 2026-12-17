import type { OpenChangeDetails } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { CoachmarkStep } from "./coachmark_step.js";

export interface CoachmarkProps {
  readonly open?: boolean | undefined;
  readonly defaultOpen?: boolean | undefined;
  readonly onOpenChange?: ((open: boolean, details?: OpenChangeDetails) => void) | undefined;
  readonly steps: readonly CoachmarkStep[];
  readonly currentStep?: number | undefined;
  readonly defaultStep?: number | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly onStepChange?: ((stepIndex: number) => void) | undefined;
  readonly onFinish?: (() => void) | undefined;
  readonly onSkip?: (() => void) | undefined;
  readonly backLabel?: string | undefined;
  readonly nextLabel?: string | undefined;
  readonly finishLabel?: string | undefined;
  readonly skipLabel?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
