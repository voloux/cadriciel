import { DisclosureController } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { DropdownMenuModel } from "../models/dropdown_menu_model.js";

import type { DropdownMenuItem } from "../types/dropdown_menu_item.js";
import type { DropdownMenuSyncOptions } from "../types/dropdown_menu_sync_options.js";
import type { DropdownMenuTriggerKeyEvent } from "../types/dropdown_menu_trigger_key_event.js";

export class DropdownMenuController extends DisclosureController {
  readonly #menuModel: DropdownMenuModel;
  #isControlled = false;
  #disabled = false;
  #onOpenChange: ((open: boolean) => void) | undefined;
  #onSelect: ((itemId: string) => void) | undefined;
  #restoreFocusNode: unknown = null;

  constructor(modelOrOpen?: DropdownMenuModel | boolean) {
    const model =
      modelOrOpen instanceof DropdownMenuModel
        ? modelOrOpen
        : new DropdownMenuModel(modelOrOpen === true);
    super(model);
    this.#menuModel = model;
  }

  syncOptions(options: DropdownMenuSyncOptions): void {
    this.#isControlled = options.controlledOpen !== undefined;
    this.#disabled = options.disabled;
    this.#onOpenChange = options.onOpenChange;
    this.#onSelect = options.onSelect;
    this.#menuModel.syncControlledOpen(options.controlledOpen);
  }

  isMenuOpen(): boolean {
    return this.#menuModel.isMenuOpen();
  }

  /** Call when the menu opens, before focus moves into it. */
  rememberFocus(triggerNode: unknown): void {
    this.#restoreFocusNode = DomInteractionController.resolveReturnFocus(triggerNode);
  }

  setOpenState(nextOpen: boolean): void {
    if (!this.#isControlled) {
      if (nextOpen) {
        this.open(DropdownMenuModel.MENU_ID);
      } else {
        this.close(DropdownMenuModel.MENU_ID);
      }
    }
    this.#onOpenChange?.(nextOpen);
  }

  closeMenu(): void {
    this.setOpenState(false);
  }

  closeMenuAndRestoreFocus(): void {
    this.setOpenState(false);
    DomInteractionController.restoreFocus(this.#restoreFocusNode);
  }

  toggleMenu(onHaptic?: () => void): void {
    if (this.#disabled) {
      return;
    }
    onHaptic?.();
    this.setOpenState(!this.isMenuOpen());
  }

  handleTriggerKeyDown(event: DropdownMenuTriggerKeyEvent): void {
    if (this.#disabled) {
      return;
    }
    const isOpen = this.isMenuOpen();
    if (event.key === "Escape" && isOpen) {
      event.preventDefault();
      this.closeMenu();
      return;
    }
    if ((event.key === "ArrowDown" || event.key === "ArrowUp") && !isOpen) {
      event.preventDefault();
      this.setOpenState(true);
    }
  }

  selectItem(item: DropdownMenuItem, onHaptic?: () => void): void {
    onHaptic?.();
    item.onSelect?.();
    this.#onSelect?.(item.id);
    if (item.type !== "checkbox") {
      this.closeMenuAndRestoreFocus();
    }
  }
}
