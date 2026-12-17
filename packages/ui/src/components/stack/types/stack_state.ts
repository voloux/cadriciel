import type { PresentationState } from "@voloux/ui/core";

export interface StackState extends PresentationState {
  readonly writingDirection: "ltr" | "rtl";
  readonly dirAttribute: "ltr" | "rtl" | "auto" | undefined;
  readonly reducedMotion: boolean;
}
