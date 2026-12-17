import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface ScrollAreaProps {
  readonly orientation?: "vertical" | "horizontal" | "both" | undefined;
  readonly showEdgeFades?: boolean | undefined;
  readonly scrollbar?: "native" | "overlay-thin" | "hidden" | undefined;
  readonly fadeSize?: number | undefined;
  readonly onRefresh?: (() => void) | undefined;
  readonly refreshing?: boolean | undefined;
  readonly dragToPan?: boolean | undefined;
  readonly onScrollOffsetChange?:
    | ((offset: { readonly x: number; readonly y: number }) => void)
    | undefined;
  readonly contentStyle?: PrimitiveStyle | undefined;
  readonly role?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
  readonly children?: ReactNode | undefined;
}
