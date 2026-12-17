import { DisclosureController } from "@voloux/ui/core";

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
      this.#restoreFocusNode = DomInteractionController.getHostDocument()?.activeElement ?? null;
      this.#focusPanelOnOpen = true;
    }
    this.setOpenState(!currentlyOpen, onTactile);
  }

  consumeFocusPanelOnOpen(panelNode: unknown): void {
    if (this.isPopoverOpen() && this.#focusPanelOnOpen) {
      this.#focusPanelOnOpen = false;
      DomInteractionController.focusDomElement(panelNode);
    }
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
