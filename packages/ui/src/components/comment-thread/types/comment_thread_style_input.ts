import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

export interface CommentThreadStyleInput {
  readonly tokens: CompiledTokenSet;
  readonly scheme: "light" | "dark";
  readonly style?: PrimitiveStyle | undefined;
}
