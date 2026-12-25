import type { BoundingRect } from "@voloux/ui/core";

export interface CoachmarkState {
  readonly uncontrolledStep: number;
  /** The place of the target in the window, `null` while the step has none that can be seen. */
  readonly targetRect: BoundingRect | null;
  /** Set as soon as the tour knows whether the target of its first step can be seen. */
  readonly hasLookedForTarget: boolean;
  /** Set while the spotlight and the card move from one target to the next one. */
  readonly isGliding: boolean;
  readonly cardRect: BoundingRect;
}
