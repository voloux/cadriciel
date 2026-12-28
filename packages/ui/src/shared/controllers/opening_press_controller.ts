import { DomInteractionController } from "./dom_interaction_controller.js";

import type { OpeningPress } from "../types/opening_press.js";
import type { OpeningPressInput } from "../types/opening_press_input.js";

/**
 * Follows the press that opened a menu when `interaction.menuOpenOnPointerDown` is on. The browser
 * sends a click at the end of that press, which must not close the menu again.
 */
export class OpeningPressController implements OpeningPress {
  #isActive = false;
  #stopWatching: (() => void) | null = null;

  readonly begin = (input: OpeningPressInput): void => {
    this.end();
    this.#isActive = true;
    const { onDrag, onEnd, pointer, triggerNode } = input;
    const stopRelease = DomInteractionController.watchPointerRelease(
      pointer.pointerId,
      () => {
        this.end();
        onEnd?.();
      },
      triggerNode,
    );
    const stopDrag =
      onDrag === undefined
        ? undefined
        : DomInteractionController.watchPointerDrag(pointer, onDrag, triggerNode);
    this.#stopWatching = (): void => {
      stopRelease();
      stopDrag?.();
    };
  };

  readonly isActive = (): boolean => this.#isActive;

  readonly consumeClick = (): boolean => {
    const endsOpeningPress = this.#isActive;
    this.#isActive = false;
    return endsOpeningPress;
  };

  end(): void {
    this.#isActive = false;
    this.#stopWatching?.();
    this.#stopWatching = null;
  }
}
