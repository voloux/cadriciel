import type { ResolvedVolouxConfig, VolouxConfig } from "@voloux/ui/config";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

export interface ProviderTheme {
  readonly sourceConfig: VolouxConfig;
  readonly config: ResolvedVolouxConfig;
  readonly tokens: CompiledTokenSet;
}
