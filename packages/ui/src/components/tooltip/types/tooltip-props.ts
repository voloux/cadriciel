import type { ReactNode } from "react";

import type { FloatingPlacement } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface TooltipProps {
  readonly content: ReactNode;
  readonly placement?: FloatingPlacement | undefined;
  readonly open?: boolean | undefined;
  readonly delayMs?: number | undefined;
  readonly disabled?: boolean | undefined;
  readonly portalDisabled?: boolean | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly children?: ReactNode | undefined;
}
