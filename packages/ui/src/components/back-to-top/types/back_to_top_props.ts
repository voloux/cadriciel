import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface BackToTopProps {
  readonly ref?: Ref<unknown> | undefined;
  readonly visible?: boolean | undefined;
  readonly progress?: number | undefined;
  readonly onPress?: (() => void) | undefined;
  readonly ariaLabel?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
