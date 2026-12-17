import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet, SemanticTone } from "@voloux/ui/tokens";

import type { TextProps } from "./text_props.js";
import type { TextState } from "./text_state.js";

export interface TextStyleInput {
  readonly tokens: CompiledTokenSet;
  readonly config: ResolvedVolouxConfig;
  readonly scheme: "light" | "dark";
  readonly state: TextState;
  readonly size?: TextProps["size"];
  readonly weight?: TextProps["weight"];
  readonly tone?: SemanticTone | undefined;
  readonly muted?: boolean | undefined;
  readonly align?: TextProps["align"];
  readonly tabularNumerals?: boolean | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
