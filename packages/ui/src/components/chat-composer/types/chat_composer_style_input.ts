import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { ChatComposerState } from "./chat_composer_state.js";

export interface ChatComposerStyleInput {
  readonly tokens: CompiledTokenSet;
  readonly config: ResolvedVolouxConfig;
  readonly scheme: "light" | "dark";
  readonly state: Readonly<ChatComposerState>;
  readonly suggestionsEntered: boolean;
  readonly style?: PrimitiveStyle | undefined;
}
