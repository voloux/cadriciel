import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { PaintStyles } from "../../../shared/index.js";
import type { AvatarState } from "./avatar_state.js";

export interface AvatarStyleInput {
  readonly tokens: CompiledTokenSet;
  readonly config: ResolvedVolouxConfig;
  readonly scheme: "light" | "dark";
  readonly state: Readonly<AvatarState>;
  /** The style that the app gives. */
  readonly given?: PaintStyles | undefined;
  /** The color of a text on the background that the app gives. */
  readonly fillInk?: string | undefined;
}
