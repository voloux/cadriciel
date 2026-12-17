import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

export interface DividerStyleInput {
  readonly orientation: "horizontal" | "vertical";
  readonly variant: "hairline" | "inset" | "dashed";
  readonly animated: boolean;
  readonly reducedMotion: boolean;
  readonly tokens: CompiledTokenSet;
  readonly config: ResolvedVolouxConfig;
  readonly scheme: "light" | "dark";
  readonly style?: PrimitiveStyle | undefined;
}
