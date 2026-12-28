import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { InlineCodeState } from "./inline_code_state.js";

export interface InlineCodeStyleInput {
  readonly tokens: CompiledTokenSet;
  readonly config: ResolvedVolouxConfig;
  readonly scheme: "light" | "dark";
  readonly state: InlineCodeState;
  readonly style?: PrimitiveStyle | undefined;
  /** The code as plain text, which tells how it may break. */
  readonly text?: string | undefined;
}
