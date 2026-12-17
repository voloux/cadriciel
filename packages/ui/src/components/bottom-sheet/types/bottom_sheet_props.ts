import type { ReactNode, RefObject } from "react";

import type { OpenChangeDetails } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface BottomSheetProps {
  readonly open?: boolean | undefined;
  readonly defaultOpen?: boolean | undefined;
  readonly onOpenChange?: ((open: boolean, details?: OpenChangeDetails) => void) | undefined;
  readonly detents?: readonly number[] | undefined;
  readonly initialDetentIndex?: number | undefined;
  readonly onDetentChange?: ((index: number) => void) | undefined;
  readonly title?: ReactNode | undefined;
  readonly description?: ReactNode | undefined;
  readonly closeOnBackdrop?: boolean | undefined;
  readonly backdropBlur?: boolean | undefined;
  readonly initialFocusRef?: RefObject<unknown> | undefined;
  readonly finalFocusRef?: RefObject<unknown> | undefined;
  readonly portalDisabled?: boolean | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly children?: ReactNode | undefined;
}
