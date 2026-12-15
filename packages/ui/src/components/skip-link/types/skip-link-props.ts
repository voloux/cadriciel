import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface SkipLinkProps {
  readonly ref?: Ref<unknown> | undefined;
  readonly targetId?: string | undefined;
  readonly label?: string | undefined;
  readonly onPress?: (() => void) | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
