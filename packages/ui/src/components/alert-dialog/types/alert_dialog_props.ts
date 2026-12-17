import type { ReactNode, RefObject } from "react";

import type { OpenChangeDetails } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

export interface AlertDialogProps {
  readonly open?: boolean | undefined;
  readonly defaultOpen?: boolean | undefined;
  readonly onOpenChange?: ((open: boolean, details?: OpenChangeDetails) => void) | undefined;
  readonly title: ReactNode;
  readonly description?: ReactNode | undefined;
  /** Optional explicit consequence description slot for destructive actions. */
  readonly consequence?: ReactNode | undefined;
  /** Optional phrase the user must type verbatim before the confirm action activates. */
  readonly confirmPhrase?: string | undefined;
  readonly confirmInputLabel?: string | undefined;
  readonly confirmLabel?: string | undefined;
  readonly cancelLabel?: string | undefined;
  readonly confirmDisabled?: boolean | undefined;
  readonly confirmLoading?: boolean | undefined;
  readonly backdropBlur?: boolean | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly initialFocusRef?: RefObject<unknown> | undefined;
  readonly finalFocusRef?: RefObject<unknown> | undefined;
  readonly onConfirm?: (() => void) | undefined;
  readonly onCancel?: (() => void) | undefined;
  readonly portalDisabled?: boolean | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly children?: ReactNode | undefined;
}
