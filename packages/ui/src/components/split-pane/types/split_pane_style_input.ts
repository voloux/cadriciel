import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet, SchemeTokenSet } from "@voloux/ui/tokens";

import type { SplitPaneState } from "./split_pane_state.js";

export interface SplitPaneStyleInput {
  readonly state: SplitPaneState;
  readonly tokens: CompiledTokenSet;
  readonly config: ResolvedVolouxConfig;
  readonly schemeTokens: SchemeTokenSet;
  readonly dragging: boolean;
  readonly hitWidthPx: number;
  readonly style?: PrimitiveStyle | undefined;
}
