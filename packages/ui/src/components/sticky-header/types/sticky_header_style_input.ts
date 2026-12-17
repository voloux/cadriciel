import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SchemeTokenSet } from "@voloux/ui/tokens";

export interface StickyHeaderStyleInput {
  readonly config: ResolvedVolouxConfig;
  readonly schemeTokens: SchemeTokenSet;
  readonly scrollProgress: number;
  readonly isHidden: boolean;
  readonly reducedMotion: boolean;
  readonly resolvedPadding: number;
  readonly style?: PrimitiveStyle | undefined;
}
