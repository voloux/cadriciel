import type { Ref, RefObject } from "react";

import type { OpenChangeDetails } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ActionSheetAction } from "./action_sheet_action.js";

export interface ActionSheetProps {
  readonly open?: boolean | undefined;
  readonly defaultOpen?: boolean | undefined;
  readonly onOpenChange?: ((open: boolean, details?: OpenChangeDetails) => void) | undefined;
  readonly title?: string | undefined;
  readonly message?: string | undefined;
  readonly actions: readonly ActionSheetAction[];
  readonly cancelLabel?: string | undefined;
  readonly onCancel?: (() => void) | undefined;
  readonly closeOnBackdropPress?: boolean | undefined;
  readonly initialFocusRef?: RefObject<unknown> | undefined;
  readonly finalFocusRef?: RefObject<unknown> | undefined;
  readonly portalDisabled?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
