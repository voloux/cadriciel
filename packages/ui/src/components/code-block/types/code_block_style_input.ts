import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { CodeBlockState } from "./code_block_state.js";

export interface CodeBlockStyleInput {
  readonly tokens: CompiledTokenSet;
  readonly config: ResolvedVolouxConfig;
  readonly scheme: "light" | "dark";
  readonly state: CodeBlockState;
  readonly copied: boolean;
  readonly canCollapse: boolean;
  readonly lineCount: number;
  readonly style?: PrimitiveStyle | undefined;
}
