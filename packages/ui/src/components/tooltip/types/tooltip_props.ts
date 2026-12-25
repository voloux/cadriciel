import type { ReactNode } from "react";

import type { FloatingPlacement, OpenChangeDetails } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface TooltipProps {
  readonly content: ReactNode;
  readonly placement?: FloatingPlacement | undefined;
  readonly open?: boolean | undefined;
  readonly defaultOpen?: boolean | undefined;
  readonly onOpenChange?: ((open: boolean, details?: OpenChangeDetails) => void) | undefined;
  readonly delayMs?: number | undefined;
  /**
   * Closes the tooltip when the element inside is pressed. It shows again as soon as its text
   * changes, for example from "Copy" to "Copied".
   */
  readonly closeOnPress?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly portalDisabled?: boolean | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly children?: ReactNode | undefined;
}
