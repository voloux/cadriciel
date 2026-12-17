import { BaseModel } from "@voloux/ui/core";

import type { ChipState } from "../types/chip_state.js";

export class ChipModel extends BaseModel<ChipState> {
  constructor(disabled = false) {
    super({
      hovered: false,
      pressed: false,
      focused: false,
      removeHovered: false,
      removeFocused: false,
      disabled,
    });
  }

  syncDisabled(disabled: boolean): void {
    this.syncStateSilent((prev) => {
      if (prev.disabled === disabled) {
        return prev;
      }
      if (disabled) {
        return {
          hovered: false,
          pressed: false,
          focused: false,
          removeHovered: false,
          removeFocused: false,
          disabled: true,
        };
      }
      return { ...prev, disabled: false };
    });
  }

  patch(partial: Partial<ChipState>): void {
    const prev = this.getState();
    this.setState({ ...prev, ...partial });
  }
}
