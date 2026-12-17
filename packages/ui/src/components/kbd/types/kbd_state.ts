import type { PresentationState } from "@voloux/ui/core";

export interface KbdState extends PresentationState {
  readonly isApple: boolean;
  readonly size: "xs" | "sm" | "md";
  readonly pressed: boolean;
}
