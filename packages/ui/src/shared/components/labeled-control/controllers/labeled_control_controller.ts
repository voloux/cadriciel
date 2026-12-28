import { NestedEventGuard } from "@voloux/ui/core";
import { DragOwnershipController } from "@voloux/ui/primitives";

import { DomInteractionController } from "../../../controllers/dom_interaction_controller.js";

import type { LabeledControlHandlers } from "../types/labeled_control_handlers.js";

/** Lets a label that lies in front of its control press, hover, and focus the control. */
export class LabeledControlController {
  #control: unknown = null;
  #isNestedPress = false;

  readonly setControl = (node: unknown): void => {
    this.#control = node;
  };

  handlePointerDown(
    event: { readonly button?: number | undefined },
    handlers: LabeledControlHandlers,
  ): void {
    const isFromControl = NestedEventGuard.isFromControl(event);
    this.#isNestedPress =
      isFromControl && !DomInteractionController.getEventPath(event).includes(this.#control);
    if (
      handlers.disabled !== true &&
      !isFromControl &&
      !DragOwnershipController.isSecondaryPress(event)
    ) {
      handlers.onPressIn();
    }
  }

  /** A press on the label gives the control the focus, as a press on the control itself does. */
  handleMouseDown(event: { readonly preventDefault: () => void }): void {
    if (!NestedEventGuard.isFromControl(event)) {
      event.preventDefault();
      DomInteractionController.focusDomElement(this.#control, { preventScroll: true });
    }
  }

  handleClick(event: object, handlers: LabeledControlHandlers): void {
    // Browsers click the label when a press on a link in it ends beside the link.
    const isNestedPress = this.#isNestedPress;
    this.#isNestedPress = false;
    if (handlers.disabled !== true && !isNestedPress && !NestedEventGuard.isFromControl(event)) {
      handlers.onPress();
    }
  }
}
