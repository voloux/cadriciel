import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { AvatarGroupState } from "./avatar_group_state.js";

export interface AvatarGroupStyleInput {
  readonly tokens: CompiledTokenSet;
  readonly config: ResolvedVolouxConfig;
  readonly scheme: "light" | "dark";
  readonly state: Readonly<AvatarGroupState>;
  readonly style?: PrimitiveStyle | undefined;
}
