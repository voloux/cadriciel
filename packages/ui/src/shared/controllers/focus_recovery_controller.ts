import { BrowserNodeGuard, InputModalityController } from "@voloux/ui/core";
import { FocusScopePrimitiveController } from "@voloux/ui/primitives";

import { DomInteractionController } from "./dom_interaction_controller.js";

/**
 * Keeps keyboard focus in place when the focused control disappears, such as the remove button of a
 * tag that was just removed. Focus moves to the control that took its place, or back to where it
 * came from once nothing is left.
 */
export class FocusRecoveryController {
  #container: HTMLElement | null = null;
  #focused: HTMLElement | null = null;
  #controlsBefore: readonly HTMLElement[] = [];
  #cameFrom: EventTarget | null = null;

  /** Call after every render with the element that holds the changing controls. */
  sync(node: unknown): void {
    const container = DomInteractionController.isHtmlElement(node) ? node : null;
    this.#recover(container);
    if (container !== this.#container) {
      this.dispose();
      this.#container = container;
      container?.addEventListener("focusin", this.#handleFocusIn);
      container?.addEventListener("focusout", this.#handleFocusOut);
    }
    this.#remember();
  }

  dispose(): void {
    this.#container?.removeEventListener("focusin", this.#handleFocusIn);
    this.#container?.removeEventListener("focusout", this.#handleFocusOut);
    this.#container = null;
    this.#focused = null;
  }

  #recover(container: HTMLElement | null): void {
    const focused = this.#focused;
    if (focused === null || FocusRecoveryController.#canHoldFocus(focused)) {
      return;
    }
    this.#focused = null;
    const active = DomInteractionController.getActiveElement(container);
    const isFocusElsewhere =
      active !== null && active !== focused && active !== active.ownerDocument.body;
    // Moving focus would open the on-screen keyboard of a touch device, and a pointer needs no focus.
    if (isFocusElsewhere || InputModalityController.getModality() === "pointer") {
      return;
    }

    const controls =
      container === null ? [] : FocusScopePrimitiveController.getFocusableElements(container);
    const previous = this.#controlsBefore.findLast((control) => controls.includes(control));
    const position = previous === undefined ? 0 : controls.indexOf(previous) + 1;
    const replacement =
      controls
        .slice(position)
        .find((control) => FocusScopePrimitiveController.isTabbable(control)) ??
      controls
        .slice(0, position)
        .findLast((control) => FocusScopePrimitiveController.isTabbable(control)) ??
      this.#cameFrom;
    DomInteractionController.restoreFocus(replacement);
  }

  #remember(): void {
    const container = this.#container;
    const active = DomInteractionController.getActiveElement(container);
    if (
      container === null ||
      !DomInteractionController.isHtmlElement(active) ||
      active === container ||
      !container.contains(active)
    ) {
      this.#focused = null;
      return;
    }
    const controls = FocusScopePrimitiveController.getFocusableElements(container);
    this.#focused = active;
    this.#controlsBefore = controls.slice(0, Math.max(0, controls.indexOf(active)));
  }

  readonly #handleFocusIn = (event: FocusEvent): void => {
    const origin = event.relatedTarget;
    if (!BrowserNodeGuard.isNode(origin) || this.#container?.contains(origin) !== true) {
      this.#cameFrom = origin;
    }
    this.#remember();
  };

  readonly #handleFocusOut = (): void => {
    // A control that is being removed loses focus as well. Only a control that is still there
    // afterwards was left by the user.
    queueMicrotask(() => {
      const focused = this.#focused;
      if (
        focused !== null &&
        FocusRecoveryController.#canHoldFocus(focused) &&
        DomInteractionController.getActiveElement(focused) !== focused
      ) {
        this.#focused = null;
      }
    });
  };

  static #canHoldFocus(control: HTMLElement): boolean {
    return control.isConnected && !control.matches(":disabled, [inert], [inert] *");
  }
}
