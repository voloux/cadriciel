import type { ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

export interface BlockquoteProps {
  readonly children?: ReactNode | undefined;
  readonly cite?: string | undefined;
  readonly author?: string | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly collapsible?: boolean | undefined;
  readonly collapsedLines?: number | undefined;
  readonly defaultExpanded?: boolean | undefined;
  readonly expandLabel?: string | undefined;
  readonly collapseLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
