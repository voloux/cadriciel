import type { CompiledTokenSet, SchemeTokenSet } from "@voloux/ui/tokens";

export interface ScopedCssVarsInput {
  readonly tokens: CompiledTokenSet;
  readonly activeTokens: SchemeTokenSet;
  readonly scheme: "light" | "dark";
  readonly reducedTransparency: boolean;
}
