import type { ReactNode, RefObject } from "react";

import type { OpenChangeDetails } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { DrawerSide } from "./drawer_side.js";
import type { DrawerSize } from "./drawer_size.js";

export interface DrawerProps {
  readonly open?: boolean | undefined;
  readonly defaultOpen?: boolean | undefined;
  readonly onOpenChange?: ((open: boolean, details?: OpenChangeDetails) => void) | undefined;
  readonly side?: DrawerSide | undefined;
  readonly size?: DrawerSize | undefined;
  readonly title?: ReactNode | undefined;
  readonly description?: ReactNode | undefined;
  readonly footer?: ReactNode | undefined;
  readonly closeOnBackdrop?: boolean | undefined;
  readonly backdropBlur?: boolean | undefined;
  readonly closeOnEscape?: boolean | undefined;
  readonly showCloseButton?: boolean | undefined;
  readonly swipeToDismiss?: boolean | undefined;
  readonly resizable?: boolean | undefined;
  readonly minSize?: number | undefined;
  readonly maxSize?: number | undefined;
  readonly onSizeChange?: ((size: number) => void) | undefined;
  readonly initialFocusRef?: RefObject<unknown> | undefined;
  readonly finalFocusRef?: RefObject<unknown> | undefined;
  readonly dir?: "ltr" | "rtl" | undefined;
  readonly portalDisabled?: boolean | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly children?: ReactNode | undefined;
}
