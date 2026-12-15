import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface SplitPaneProps {
  readonly orientation?: "horizontal" | "vertical" | undefined;
  readonly initialRatio?: number | undefined;
  readonly ratio?: number | undefined;
  readonly minRatio?: number | undefined;
  readonly maxRatio?: number | undefined;
  readonly step?: number | undefined;
  readonly snapRatios?: readonly number[] | undefined;
  readonly collapsible?: boolean | undefined;
  readonly onRatioChange?: ((ratio: number) => void) | undefined;
  readonly primary: ReactNode;
  readonly secondary: ReactNode;
  readonly handleLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
