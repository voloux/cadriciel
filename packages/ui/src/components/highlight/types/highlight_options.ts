import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { SemanticTone } from "@voloux/ui/tokens";

export interface HighlightOptions {
  readonly tone?: SemanticTone | undefined;
  readonly caseSensitive?: boolean | undefined;
  readonly systemReducedMotion: boolean;
  readonly configReducedMotion: ResolvedVolouxConfig["motion"]["reducedMotion"];
}
