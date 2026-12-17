import type { ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface TextSlotProps {
  readonly content: ReactNode;
  readonly style?: PrimitiveStyle | undefined;
}
