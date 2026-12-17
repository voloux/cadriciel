import { BaseModel } from "@voloux/ui/core";

import type { ActionBarState } from "../types/action_bar_state.js";

export class ActionBarModel extends BaseModel<ActionBarState> {
  constructor(selectedCount = 0) {
    super({ visible: selectedCount > 0, clearHovered: false, clearFocused: false });
  }

  syncSelectedCount(selectedCount: number): void {
    const visible = selectedCount > 0;
    this.syncStateSilent((prev) => {
      if (prev.visible === visible) {
        return prev;
      }
      return {
        visible,
        clearHovered: visible ? prev.clearHovered : false,
        clearFocused: visible ? prev.clearFocused : false,
      };
    });
  }

  setClearHovered(clearHovered: boolean): void {
    const state = this.getState();
    if (state.clearHovered !== clearHovered) {
      this.setState({ ...state, clearHovered });
    }
  }

  setClearFocused(clearFocused: boolean): void {
    const state = this.getState();
    if (state.clearFocused !== clearFocused) {
      this.setState({ ...state, clearFocused });
    }
  }
}
