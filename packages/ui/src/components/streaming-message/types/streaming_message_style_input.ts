import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { StreamingMessageState } from "./streaming_message_state.js";

export interface StreamingMessageStyleInput {
  readonly tokens: CompiledTokenSet;
  readonly config: ResolvedVolouxConfig;
  readonly scheme: "light" | "dark";
  readonly state: Readonly<StreamingMessageState>;
  readonly reasoningExpanded: boolean;
  readonly reasoningTransition?: string | undefined;
  readonly actionsEntered: boolean;
  readonly style?: PrimitiveStyle | undefined;
}
