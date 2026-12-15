import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { CompiledTokenSet, SchemeTokenSet } from "@voloux/ui/tokens";

export interface VolouxContextValue {
  readonly config: ResolvedVolouxConfig;
  readonly tokens: CompiledTokenSet;
  readonly scheme: "light" | "dark";
  readonly activeTokens: SchemeTokenSet;
  readonly reducedTransparency: boolean;
  readonly setScheme: (scheme: "system" | "light" | "dark") => void;
}
