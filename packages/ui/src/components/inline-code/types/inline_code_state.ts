import type { PresentationState } from "@voloux/ui/core";
import type { SemanticTone } from "@voloux/ui/tokens";

export interface InlineCodeState extends PresentationState {
  readonly tone: SemanticTone;
  readonly size: "xs" | "sm" | "md";
  readonly copyable: boolean;
  readonly resolvedCopyValue: string;
  readonly copiedLabel: string;
  readonly hovered: boolean;
  readonly pressed: boolean;
  readonly reducedMotion: boolean;
}
