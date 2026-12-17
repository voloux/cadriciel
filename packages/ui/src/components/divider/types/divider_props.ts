import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface DividerProps {
  readonly orientation?: "horizontal" | "vertical" | undefined;
  readonly variant?: "hairline" | "inset" | "dashed" | undefined;
  readonly label?: ReactNode | undefined;
  readonly animated?: boolean | undefined;
  readonly decorative?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
