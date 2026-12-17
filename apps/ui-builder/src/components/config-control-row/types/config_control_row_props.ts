import type { ResolvedVolouxConfig, VolouxConfig } from "@voloux/ui/config";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { ConfigControlDefinition } from "../../../builder-config/index.ts";

export interface ConfigControlRowProps {
  readonly definition: ConfigControlDefinition;
  readonly config: VolouxConfig;
  readonly resolvedConfig: ResolvedVolouxConfig;
  readonly compiledTokens: CompiledTokenSet;
  readonly onSetValue: (path: string, value: unknown) => void;
  readonly onUnsetValue: (path: string) => void;
}
