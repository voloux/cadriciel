import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

export interface PricingTierCardStyleInput {
  readonly config: ResolvedVolouxConfig;
  readonly tokens: CompiledTokenSet;
  readonly scheme: "light" | "dark";
  readonly recommended: boolean;
  readonly ctaHovered: boolean;
  readonly ctaFocused: boolean;
  readonly reducedMotion: boolean;
}
