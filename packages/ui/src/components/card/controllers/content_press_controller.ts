import { DragOwnershipController } from "@voloux/ui/primitives";

import { DomInteractionController } from "../../../shared/index.js";
import { hasSelectedText } from "../utils/has_selected_text.js";
import { isNestedInteractiveEvent } from "../utils/is_nested_interactive_event.js";

import type { ContentPressEvent } from "../types/content_press_event.js";

/**
 * Passes the presses on the content of a card on to the button that lies behind it. Controls in the
 * content keep their presses and drags, and the mouse can select text there.
 */
export class ContentPressController {
  /** A hand is never quite still, so a few pixels do not make a drag. */
  static readonly #DRAG_DISTANCE_PX = 4;

  #button: unknown = null;
  #isTaken = false;
  #press: ContentPressEvent | null = null;

  readonly setButton = (node: unknown): void => {
    this.#button = node;
  };

  /** Follows a new press. Returns `false` when it belongs to something in the content. */
  begin(event: ContentPressEvent): boolean {
    const { clientX, clientY, currentTarget, nativeEvent, pointerId } = event;
    this.#press = { clientX, clientY, currentTarget, nativeEvent, pointerId };
    this.#isTaken = isNestedInteractiveEvent(event);
    return !this.isTaken();
  }

  /** Whether something in the content has the press by now, such as an item that is dragged. */
  isTaken(): boolean {
    if (this.#press !== null && DragOwnershipController.isCapturedInside(this.#press)) {
      this.#isTaken = true;
    }
    return this.#isTaken;
  }

  /** Whether a click presses the card. The button has the focus then, as after its own clicks. */
  accept(event: ContentPressEvent): boolean {
    const press = this.#press;
    const isTaken = this.#isTaken;
    this.#press = null;
    this.#isTaken = false;
    // A press that ends beside its control clicks the content, and so does selecting text. Only
    // clicks of a pointer belong to the press before them.
    const isOfPress = press !== null && event.detail !== 0;
    if (
      isNestedInteractiveEvent(event) ||
      (isOfPress && (isTaken || ContentPressController.#selectsText(press, event)))
    ) {
      return false;
    }
    this.focusButton();
    return true;
  }

  focusButton(): void {
    DomInteractionController.focusDomElement(this.#button, { preventScroll: true });
  }

  static #selectsText(press: ContentPressEvent, click: ContentPressEvent): boolean {
    const { clientX = 0, clientY = 0 } = press;
    const distance = Math.hypot(
      (click.clientX ?? clientX) - clientX,
      (click.clientY ?? clientY) - clientY,
    );
    return (
      distance > ContentPressController.#DRAG_DISTANCE_PX && hasSelectedText(click.currentTarget)
    );
  }
}
