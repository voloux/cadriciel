import type { ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

export interface TextProps {
  readonly variant?: "body" | "label" | "caption" | "overline" | undefined;
  readonly size?: "xs" | "sm" | "md" | "lg" | "xl" | undefined;
  readonly weight?: "regular" | "medium" | "semibold" | "bold" | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly muted?: boolean | undefined;
  readonly align?: "left" | "center" | "right" | "justify" | "start" | "end" | undefined;
  readonly numberOfLines?: number | undefined;
  readonly expandable?: boolean | undefined;
  readonly defaultExpanded?: boolean | undefined;
  readonly expandLabel?: string | undefined;
  readonly collapseLabel?: string | undefined;
  readonly tabularNumerals?: boolean | undefined;
  readonly selectable?: boolean | undefined;
  readonly as?: "span" | "p" | "label" | "strong" | "em" | undefined;
  readonly htmlFor?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly children?: ReactNode | undefined;
}
