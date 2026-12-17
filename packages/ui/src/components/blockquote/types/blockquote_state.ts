import type { PresentationState } from "@voloux/ui/core";
import type { SemanticTone } from "@voloux/ui/tokens";

export interface BlockquoteState extends PresentationState {
  readonly tone: SemanticTone;
  readonly collapsedLines: number;
  readonly isCollapsible: boolean;
  readonly expanded: boolean;
  readonly clamped: boolean;
  readonly toggleHovered: boolean;
  readonly togglePressed: boolean;
  readonly reducedMotion: boolean;
  readonly collapseDelayMs: number;
  readonly hasAuthor: boolean;
  readonly hasCite: boolean;
  readonly expandLabel: string;
  readonly collapseLabel: string;
}
