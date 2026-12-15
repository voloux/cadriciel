import type { ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

export interface InlineCodeProps {
  readonly children?: ReactNode | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly size?: "xs" | "sm" | "md" | undefined;
  readonly copyable?: boolean | undefined;
  readonly copyValue?: string | undefined;
  readonly copiedLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
