import type { PressedPointer } from "./pressed_pointer.js";

export interface OpeningPressInput {
  /** The event of the press. */
  readonly pointer: PressedPointer;
  readonly triggerNode: unknown;
  /** Runs once when the pointer moves away from where it was pressed, before it is released. */
  readonly onDrag?: (() => void) | undefined;
  /** Runs after the release and its click. */
  readonly onEnd?: (() => void) | undefined;
}
