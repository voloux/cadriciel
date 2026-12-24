import { BaseController, InteractionController } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { SplitButtonModel } from "../models/split_button_model.js";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { SplitButtonFocusTarget } from "../types/split_button_focus_target.js";
import type { SplitButtonMenuItem } from "../types/split_button_menu_item.js";
import type { SplitButtonState } from "../types/split_button_state.js";

export class SplitButtonController extends BaseController<SplitButtonState, SplitButtonModel> {
  constructor(modelOrDisabled?: SplitButtonModel | boolean, loading = false) {
    super(
      modelOrDisabled instanceof SplitButtonModel
        ? modelOrDisabled
        : new SplitButtonModel(modelOrDisabled === true, loading),
    );
  }

  static resolveTargetItem(
    menuItems: readonly SplitButtonMenuItem[],
    target: SplitButtonFocusTarget,
    fromIndex: number,
  ): { readonly index: number; readonly id: string } | null {
    const enabled = menuItems
      .map((item, index) => ({ item, index }))
      .filter((entry) => entry.item.disabled !== true);
    if (enabled.length === 0) {
      return null;
    }
    let position = 0;
    if (target === "last") {
      position = enabled.length - 1;
    } else if (target === "next") {
      const after = enabled.findIndex((entry) => entry.index > fromIndex);
      position = after === -1 ? 0 : after;
    } else if (target === "previous") {
      position = enabled.length - 1;
      for (let cursor = enabled.length - 1; cursor >= 0; cursor -= 1) {
        const candidate = enabled[cursor];
        if (candidate !== undefined && candidate.index < fromIndex) {
          position = cursor;
          break;
        }
      }
    }
    const next = enabled[position];
    if (next === undefined) {
      return null;
    }
    return { index: next.index, id: next.item.id };
  }

  syncExternal(disabled: boolean, loading: boolean): void {
    this.model.syncExternal(disabled, loading);
  }

  isBlocked(): boolean {
    const state = this.getState();
    return state.disabled || state.loading;
  }

  openMenu(): void {
    if (!this.isBlocked()) {
      this.model.patch({ menuOpen: true });
    }
  }

  closeMenu(focusNode?: unknown): void {
    this.model.patch({ menuOpen: false });
    if (focusNode !== undefined) {
      DomInteractionController.focusDomElement(focusNode);
    }
  }

  toggleMenu(): void {
    if (!this.isBlocked()) {
      this.model.patch({ menuOpen: !this.getState().menuOpen });
    }
  }

  setActiveIndex(activeIndex: number): void {
    if (this.getState().activeIndex !== activeIndex) {
      this.model.patch({ activeIndex });
    }
  }

  handlePrimaryHoverIn(): void {
    if (!this.isBlocked()) {
      this.model.patch({ primaryHovered: true });
    }
  }

  handlePrimaryHoverOut(): void {
    this.model.patch({ primaryHovered: false, primaryPressed: false });
  }

  handlePrimaryPressIn(): void {
    if (!this.isBlocked()) {
      this.model.patch({ primaryPressed: true });
    }
  }

  handlePrimaryPressOut(): void {
    this.model.patch({ primaryPressed: false });
  }

  handlePrimaryFocus(focusVisible: boolean): void {
    this.model.patch({ primaryFocused: focusVisible });
  }

  handlePrimaryBlur(): void {
    this.model.patch({ primaryFocused: false, primaryPressed: false });
  }

  handleTriggerHoverIn(): void {
    if (!this.isBlocked()) {
      this.model.patch({ triggerHovered: true });
    }
  }

  handleTriggerHoverOut(): void {
    this.model.patch({ triggerHovered: false, triggerPressed: false });
  }

  handleTriggerPressIn(): void {
    if (!this.isBlocked()) {
      this.model.patch({ triggerPressed: true });
    }
  }

  handleTriggerPressOut(): void {
    this.model.patch({ triggerPressed: false });
  }

  handleTriggerFocus(focusVisible: boolean): void {
    this.model.patch({ triggerFocused: focusVisible });
  }

  handleTriggerBlur(): void {
    this.model.patch({ triggerFocused: false, triggerPressed: false });
  }

  handleItemFocus(index: number, itemId: string, focusVisible: boolean): void {
    this.model.patch({
      activeIndex: index,
      focusedItemId: focusVisible ? itemId : this.getState().focusedItemId,
    });
  }

  handleItemBlur(itemId: string): void {
    const state = this.getState();
    this.model.patch({
      focusedItemId: state.focusedItemId === itemId ? null : state.focusedItemId,
      pressedItemId: state.pressedItemId === itemId ? null : state.pressedItemId,
    });
  }

  handleItemHoverIn(index: number, disabled: boolean | undefined): void {
    if (disabled !== true) {
      this.setActiveIndex(index);
    }
  }

  handleItemHoverOut(itemId: string): void {
    if (this.getState().pressedItemId === itemId) {
      this.model.patch({ pressedItemId: null });
    }
  }

  handleItemPressIn(itemId: string, disabled: boolean | undefined): void {
    if (disabled !== true) {
      this.model.patch({ pressedItemId: itemId });
    }
  }

  handleItemPressOut(itemId: string): void {
    if (this.getState().pressedItemId === itemId) {
      this.model.patch({ pressedItemId: null });
    }
  }

  /** State of the shared frame. Focus is left out: each half draws a ring of its own. */
  resolveSurfaceState(): SurfaceInteractionState {
    const state = this.getState();
    return InteractionController.deriveSurfaceState(
      state.disabled,
      state.loading,
      state.primaryPressed || state.triggerPressed,
      false,
      state.primaryHovered || state.triggerHovered,
    );
  }
}
