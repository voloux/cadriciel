import type { ReleasedPointer } from "../../../shared/index.js";

/** The reaction that is pressed, and the pointer that presses it. */
export interface ReactionPressTarget {
  readonly pointer: ReleasedPointer;
  readonly reactionId: string;
}
