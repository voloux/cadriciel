import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet, SchemeTokenSet } from "@voloux/ui/tokens";

import type { ChatComposerState } from "./chat_composer_state.js";

export interface ChatComposerStyleInput {
  readonly tokens: CompiledTokenSet;
  readonly config: ResolvedVolouxConfig;
  /** The colors for what lies on the frame of the composer. */
  readonly schemeTokens: SchemeTokenSet;
  readonly state: Readonly<ChatComposerState>;
  readonly suggestionsEntered: boolean;
  /** The lines of text after which the input scrolls. */
  readonly maxRows: number;
  readonly style?: PrimitiveStyle | undefined;
}
