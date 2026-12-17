import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface CollapsibleProps {
  readonly open?: boolean | undefined;
  readonly defaultOpen?: boolean | undefined;
  readonly onOpenChange?: ((open: boolean) => void) | undefined;
  readonly keepMounted?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly trigger: ReactNode;
  readonly children?: ReactNode | undefined;
  readonly ariaExpanded?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
