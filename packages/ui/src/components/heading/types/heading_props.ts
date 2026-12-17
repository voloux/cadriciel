import type { ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

export interface HeadingProps {
  readonly level?: 1 | 2 | 3 | 4 | 5 | 6 | undefined;
  readonly size?:
    | "xs"
    | "sm"
    | "md"
    | "lg"
    | "xl"
    | "displaySm"
    | "displayMd"
    | "displayLg"
    | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly align?: "left" | "center" | "right" | "justify" | "start" | "end" | undefined;
  readonly numberOfLines?: number | undefined;
  readonly selectable?: boolean | undefined;
  readonly anchorId?: string | undefined;
  readonly anchorHref?: string | undefined;
  readonly copyAnchorLabel?: string | undefined;
  readonly copiedAnchorLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly children?: ReactNode | undefined;
}
