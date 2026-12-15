import type { ReactNode } from "react";

import type { FloatingPlacement } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface PopoverProps {
  readonly open?: boolean | undefined;
  readonly defaultOpen?: boolean | undefined;
  readonly onOpenChange?: ((open: boolean) => void) | undefined;
  readonly trigger: ReactNode;
  readonly placement?: FloatingPlacement | undefined;
  readonly offset?: number | undefined;
  readonly showArrow?: boolean | undefined;
  readonly closeOnEscape?: boolean | undefined;
  readonly closeOnOutsidePress?: boolean | undefined;
  readonly portalDisabled?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly children?: ReactNode | undefined;
}
