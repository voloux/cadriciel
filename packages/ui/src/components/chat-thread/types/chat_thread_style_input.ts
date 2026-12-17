import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { ChatThreadState } from "./chat_thread_state.js";

export interface ChatThreadStyleInput {
  readonly tokens: CompiledTokenSet;
  readonly config: ResolvedVolouxConfig;
  readonly scheme: "light" | "dark";
  readonly state: Readonly<ChatThreadState>;
  readonly typingEntered: boolean;
  readonly jumpEntered: boolean;
  readonly style?: PrimitiveStyle | undefined;
}
