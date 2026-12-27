import { BrowserNodeGuard, isComposingKeyEvent } from "@voloux/ui/core";
import { FocusScopePrimitiveController } from "@voloux/ui/primitives";

import { DomInteractionController } from "./dom_interaction_controller.js";

/** Lets Escape close a panel while none of its controls has the focus. */
export class PanelEscapeController {
  /**
   * Listens for Escape while the focus is elsewhere, as after a press beside the controls of the
   * panel or after the app has opened it. What was opened above it, such as a dialog, gets the key
   * first. Returns a function that ends it.
   */
  static watch(depth: number, onEscape: (event: KeyboardEvent) => void): () => void {
    const hostDocument = DomInteractionController.getHostDocument();
    const id = FocusScopePrimitiveController.registerEscape(depth);
    const handleDocumentKeyDown = (event: KeyboardEvent): void => {
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        !isComposingKeyEvent(event) &&
        FocusScopePrimitiveController.isTopEscape(id) &&
        FocusScopePrimitiveController.markEscapeHandled(event)
      ) {
        event.preventDefault();
        onEscape(event);
      }
    };
    hostDocument?.addEventListener("keydown", handleDocumentKeyDown);
    return (): void => {
      FocusScopePrimitiveController.unregisterEscape(id);
      hostDocument?.removeEventListener("keydown", handleDocumentKeyDown);
    };
  }

  /** The control that an anchored panel belongs to, as long as the panel is open. */
  static findControl(panel: unknown): Element | undefined {
    if (!BrowserNodeGuard.isElement(panel)) {
      return undefined;
    }
    const anchor = panel.closest("[data-vx-anchor-layer]")?.parentElement;
    const expanded = [...(anchor?.querySelectorAll('[aria-expanded="true"]') ?? [])];
    // A date field has two, and a finger would get the on-screen keyboard from the text field.
    return expanded.findLast((control) => !panel.contains(control));
  }

  /**
   * Gives the focus back to the control of a panel when a press beside the controls of the panel
   * has taken it away. The page has it then, or whatever else around the panel can have it.
   */
  static returnFocus(panel: unknown, control: unknown): void {
    const active = DomInteractionController.getActiveElement(panel);
    if (
      active === null ||
      (BrowserNodeGuard.isNode(panel) && (active.contains(panel) || panel.contains(active)))
    ) {
      DomInteractionController.focusDomElement(control);
    }
  }
}
