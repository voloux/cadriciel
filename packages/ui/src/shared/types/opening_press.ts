import type { OpeningPressInput } from "./opening_press_input.js";

export interface OpeningPress {
  /** Call when a pointer that is still down opens the menu. */
  readonly begin: (input: OpeningPressInput) => void;
  /** `true` from `begin` until the pointer is released. */
  readonly isActive: () => boolean;
  /** Call for each click on the trigger: `true` when it only ends the press that opened the menu. */
  readonly consumeClick: () => boolean;
}
