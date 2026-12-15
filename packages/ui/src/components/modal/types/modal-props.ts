import type { ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface ModalProps {
  readonly open: boolean;
  readonly onOpenChange?: ((open: boolean) => void) | undefined;
  readonly title?: ReactNode | undefined;
  readonly description?: ReactNode | undefined;
  readonly footer?: ReactNode | undefined;
  readonly size?: "sm" | "md" | "lg" | "xl" | "full" | undefined;
  readonly nestingDepth?: number | undefined;
  readonly closeOnBackdrop?: boolean | undefined;
  readonly closeOnEscape?: boolean | undefined;
  readonly showCloseButton?: boolean | undefined;
  readonly resizable?: boolean | undefined;
  readonly minWidth?: number | undefined;
  readonly maxWidth?: number | undefined;
  readonly onSizeChange?: ((width: number) => void) | undefined;
  readonly draggable?: boolean | undefined;
  readonly swipeToDismiss?: boolean | undefined;
  readonly portalDisabled?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly children?: ReactNode | undefined;
}
