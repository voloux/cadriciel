import type { RefObject } from "react";

import type { FloatingPlacement } from "@voloux/ui/core";

export interface CoachmarkStep {
  readonly id?: string | undefined;
  readonly title: string;
  readonly description: string;
  readonly targetLabel?: string | undefined;
  readonly targetRef?: RefObject<unknown> | undefined;
  readonly targetSelector?: string | undefined;
  readonly placement?: FloatingPlacement | undefined;
  readonly spotlightPadding?: number | undefined;
}
