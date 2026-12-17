import type { PresentationState } from "@voloux/ui/core";

export interface SplitPaneState extends PresentationState {
  readonly orientation: "horizontal" | "vertical";
  readonly isHorizontal: boolean;
  readonly minRatio: number;
  readonly maxRatio: number;
  readonly step: number;
  readonly collapsible: boolean;
  readonly defaultRatio: number;
  readonly internalRatio: number;
  readonly currentRatio: number;
  readonly focused: boolean;
  readonly hovered: boolean;
  readonly containerSpan: number;
  readonly effectiveSpan: number;
  readonly resizingEnabled: boolean;
  readonly handleInteractive: boolean;
  readonly doubleClickWindowMs: number;
  readonly reducedMotion: boolean;
}
