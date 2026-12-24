import { DisclosureController } from "@voloux/ui/core";
import { FocusScopePrimitiveController } from "@voloux/ui/primitives";

import { DomInteractionController } from "../../../shared/index.js";
import { PopoverModel } from "../models/popover_model.js";

import type { PopoverKeyEvent } from "../types/popover_key_event.js";
import type { PopoverSyncOptions } from "../types/popover_sync_options.js";

export class PopoverController extends DisclosureController {
  readonly #popoverModel: PopoverModel;
  #isControlled = false;
  #closeOnEscape = true;
  #onOpenChange: ((open: boolean) => void) | undefined;
  #restoreFocusNode: unknown = null;
  #focusPanelOnOpen = false;

  constructor(modelOrOpen?: PopoverModel | boolean) {
    const model =
      modelOrOpen instanceof PopoverModel ? modelOrOpen : new PopoverModel(modelOrOpen === true);
    super(model);
    this.#popoverModel = model;
  }

  syncOptions(options: PopoverSyncOptions): void {
    this.#isControlled = options.controlledOpen !== undefined;
    this.#closeOnEscape = options.closeOnEscape;
    this.#onOpenChange = options.onOpenChange;
    this.#popoverModel.syncControlledOpen(options.controlledOpen);
  }

  isPopoverOpen(): boolean {
    return this.#popoverModel.isPopoverOpen();
  }

  setOpenState(nextOpen: boolean, onTactile?: () => void): void {
    if (nextOpen !== this.isPopoverOpen()) {
      onTactile?.();
    }
    if (!this.#isControlled) {
      if (nextOpen) {
        this.open(PopoverModel.POPOVER_ID);
      } else {
        this.close(PopoverModel.POPOVER_ID);
      }
    }
    this.#onOpenChange?.(nextOpen);
  }

  closePopover(onTactile?: () => void): void {
    this.setOpenState(false, onTactile);
  }

  togglePopover(onTactile?: () => void): void {
    const currentlyOpen = this.isPopoverOpen();
    if (!currentlyOpen) {
      this.#focusPanelOnOpen = true;
    }
    this.setOpenState(!currentlyOpen, onTactile);
  }

  /** Call when the panel opens, before focus moves into it. */
  rememberFocus(triggerNode: unknown): void {
    this.#restoreFocusNode = DomInteractionController.resolveReturnFocus(triggerNode);
  }

  consumeFocusPanelOnOpen(panelNode: unknown): void {
    if (this.isPopoverOpen() && this.#focusPanelOnOpen) {
      this.#focusPanelOnOpen = false;
      DomInteractionController.focusDomElement(panelNode);
    }
  }

  /**
   * A portaled panel is the last thing in the document, so Tab would leave it for the browser's own
   * controls. Focus returns to the trigger first: the browser then carries on from there, and
   * Shift+Tab stops on the trigger itself.
   */
  handlePanelTab(event: PopoverKeyEvent, panelNode: unknown): void {
    if (!DomInteractionController.isHtmlElement(panelNode)) {
      return;
    }
    const isBackward = event.shiftKey === true;
    const controls = FocusScopePrimitiveController.getFocusableElements(panelNode);
    const active = FocusScopePrimitiveController.getDeepActiveElement(panelNode);
    // -1 while the panel itself has focus, as it does right after opening.
    const activeIndex = active === null ? -1 : controls.indexOf(active);
    const controlsAhead = isBackward
      ? controls.slice(0, Math.max(0, activeIndex))
      : controls.slice(activeIndex + 1);
    if (controlsAhead.some((node) => FocusScopePrimitiveController.isTabbable(node))) {
      return;
    }
    if (isBackward) {
      event.preventDefault();
    }
    DomInteractionController.restoreFocus(this.#restoreFocusNode);
  }

  handleKeyDown(event: PopoverKeyEvent, onTactile?: () => void): void {
    if (event.key === "Escape" && this.isPopoverOpen() && this.#closeOnEscape) {
      event.preventDefault();
      event.stopPropagation();
      this.closePopover(onTactile);
      DomInteractionController.focusDomElement(this.#restoreFocusNode);
    }
  }
}
