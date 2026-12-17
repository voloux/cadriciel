import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { SemanticTone } from "@voloux/ui/tokens";

export interface BlockquoteOptions {
  readonly tone?: SemanticTone | undefined;
  readonly collapsible?: boolean | undefined;
  readonly collapsedLines?: number | undefined;
  readonly defaultExpanded?: boolean | undefined;
  readonly expandLabel?: string | undefined;
  readonly collapseLabel?: string | undefined;
  readonly hasAuthor: boolean;
  readonly hasCite: boolean;
  readonly systemReducedMotion: boolean;
  readonly configReducedMotion: ResolvedVolouxConfig["motion"]["reducedMotion"];
  readonly durationScale: number;
}
