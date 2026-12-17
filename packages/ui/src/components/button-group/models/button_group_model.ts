import { BaseModel } from "@voloux/ui/core";

import type { ButtonGroupState } from "../types/button_group_state.js";

export class ButtonGroupModel extends BaseModel<ButtonGroupState> {
  readonly #selectedElements = new Set<unknown>();

  constructor(disabled = false) {
    super({ hovered: false, focused: false, activeElement: null, disabled });
  }

  syncDisabled(disabled: boolean): void {
    this.syncStateSilent((prev) => {
      const nextHovered = disabled ? false : prev.hovered;
      const nextFocused = disabled ? false : prev.focused;
      if (
        prev.disabled === disabled &&
        prev.hovered === nextHovered &&
        prev.focused === nextFocused
      ) {
        return prev;
      }
      return { ...prev, disabled, hovered: nextHovered, focused: nextFocused };
    });
  }

  setHovered(hovered: boolean): void {
    const state = this.getState();
    const nextHovered = state.disabled ? false : hovered;
    if (state.hovered !== nextHovered) {
      this.setState({ ...state, hovered: nextHovered });
    }
  }

  setFocused(focused: boolean): void {
    const state = this.getState();
    const nextFocused = state.disabled ? false : focused;
    if (state.focused !== nextFocused) {
      this.setState({ ...state, focused: nextFocused });
    }
  }

  reportSelectedElement(element: unknown, selected: boolean): void {
    if (element === null || element === undefined) {
      return;
    }
    if (selected) {
      this.#selectedElements.add(element);
    } else {
      this.#selectedElements.delete(element);
    }
    const first = this.#selectedElements.values().next();
    const nextActive: unknown =
      this.#selectedElements.size === 1 && first.done !== true ? first.value : null;
    const state = this.getState();
    if (state.activeElement !== nextActive) {
      this.setState({ ...state, activeElement: nextActive });
    }
  }
}
