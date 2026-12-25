import type { ReactNode, RefObject } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { CoachmarkStep } from "./coachmark_step.js";

export interface CoachmarkCardProps {
  readonly steps: readonly CoachmarkStep[];
  readonly step: CoachmarkStep;
  readonly activeIndex: number;
  readonly tone: SemanticTone;
  readonly radius: number;
  readonly descriptionId: string;
  readonly nextButtonRef: RefObject<unknown>;
  /** Set while the text scrolls because the window is too low for the whole card. */
  readonly isScrolling: boolean;
  readonly backLabel?: string | undefined;
  readonly nextLabel?: string | undefined;
  readonly finishLabel?: string | undefined;
  readonly skipLabel?: string | undefined;
  readonly onBack: () => void;
  readonly onNext: () => void;
  readonly onSkip: () => void;
  readonly onSelectStep: (stepIndex: number) => void;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  /** The arrow at the edge of the card. */
  readonly children?: ReactNode | undefined;
}
