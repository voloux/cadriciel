import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

export interface HighlightProps {
  readonly text: string;
  readonly queries: readonly string[];
  readonly activeMatchIndex?: number | undefined;
  readonly caseSensitive?: boolean | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
