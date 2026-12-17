import type { ReactNode, RefObject } from "react";

import type { OpenChangeDetails } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ModalSize } from "./modal_size.js";

export interface ModalProps {
  readonly open?: boolean | undefined;
  readonly defaultOpen?: boolean | undefined;
  readonly onOpenChange?: ((open: boolean, details?: OpenChangeDetails) => void) | undefined;
  readonly title?: ReactNode | undefined;
  readonly description?: ReactNode | undefined;
  readonly footer?: ReactNode | undefined;
  readonly size?: ModalSize | undefined;
  readonly nestingDepth?: number | undefined;
  readonly closeOnBackdrop?: boolean | undefined;
  readonly backdropBlur?: boolean | undefined;
  readonly closeOnEscape?: boolean | undefined;
  readonly showCloseButton?: boolean | undefined;
  readonly resizable?: boolean | undefined;
  readonly minWidth?: number | undefined;
  readonly maxWidth?: number | undefined;
  readonly onSizeChange?: ((width: number) => void) | undefined;
  readonly draggable?: boolean | undefined;
  readonly swipeToDismiss?: boolean | undefined;
  readonly initialFocusRef?: RefObject<unknown> | undefined;
  readonly finalFocusRef?: RefObject<unknown> | undefined;
  readonly portalDisabled?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly children?: ReactNode | undefined;
}
