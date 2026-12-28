import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

export interface DiffViewerStyleInput {
  readonly config: ResolvedVolouxConfig;
  readonly tokens: CompiledTokenSet;
  readonly scheme: "light" | "dark";
  readonly lineCount: number;
  readonly splitPercent: number;
  readonly splitHitWidthPx: number;
  readonly reducedMotion: boolean;
  readonly style?: PrimitiveStyle | undefined;
}
