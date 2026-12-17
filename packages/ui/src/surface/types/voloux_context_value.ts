import type { ResolvedVolouxConfig, VolouxConfig } from "@voloux/ui/config";
import type { CompiledTokenSet, SchemeTokenSet } from "@voloux/ui/tokens";

export interface VolouxContextValue {
  readonly config: ResolvedVolouxConfig;
  /**
   * The explicit, unresolved configuration this provider contributes (its own `config` merged over
   * every ancestor's). Nested providers inherit from this rather than from `config`, so derived
   * values are always recomputed from the values the application actually supplied.
   */
  readonly sourceConfig: VolouxConfig;
  readonly tokens: CompiledTokenSet;
  readonly scheme: "light" | "dark";
  readonly activeTokens: SchemeTokenSet;
  readonly reducedTransparency: boolean;
  readonly direction: "ltr" | "rtl";
  readonly prefersContrastMore: boolean;
  readonly setScheme: (scheme: "system" | "light" | "dark") => void;
}
