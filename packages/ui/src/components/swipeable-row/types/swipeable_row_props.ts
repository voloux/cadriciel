import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { SwipeAction } from "./swipe_action.js";

export interface SwipeableRowProps {
  readonly leadingActions?: readonly SwipeAction[] | undefined;
  readonly trailingActions?: readonly SwipeAction[] | undefined;
  readonly children?: ReactNode | undefined;
  readonly thresholdPx?: number | undefined;
  readonly velocityThreshold?: number | undefined;
  readonly disabled?: boolean | undefined;
  readonly onSwipeCommit?: ((direction: "positive" | "negative") => void) | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
