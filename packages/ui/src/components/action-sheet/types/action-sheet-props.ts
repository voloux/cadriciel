import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ActionSheetAction } from "./action-sheet-action.js";

export interface ActionSheetProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly title?: string | undefined;
  readonly message?: string | undefined;
  readonly actions: readonly ActionSheetAction[];
  readonly cancelLabel?: string | undefined;
  readonly onCancel?: (() => void) | undefined;
  readonly closeOnBackdropPress?: boolean | undefined;
  readonly portalDisabled?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
