import type { PresentationState } from "@voloux/ui/core";

export interface DividerState extends PresentationState {
  readonly orientation: "horizontal" | "vertical";
  readonly variant: "hairline" | "inset" | "dashed";
  readonly hasLabel: boolean;
  readonly isDecorative: boolean;
  readonly animated: boolean;
  readonly reducedMotion: boolean;
  readonly labelledName?: string | undefined;
}
