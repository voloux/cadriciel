import type { PresentationState } from "@voloux/ui/core";
import type { SemanticTone } from "@voloux/ui/tokens";

export interface HighlightState extends PresentationState {
  readonly tone: SemanticTone;
  readonly caseSensitive: boolean;
  readonly reducedMotion: boolean;
}
