import { BaseModel } from "@voloux/ui/core";

import type { DropdownMenuItem } from "../types/dropdown_menu_item.js";
import type { DropdownMenuPanelState } from "../types/dropdown_menu_panel_state.js";

export class DropdownMenuPanelModel extends BaseModel<DropdownMenuPanelState> {
  constructor(initialActiveIndex = 0) {
    super({ activeFocusableIndex: initialActiveIndex, openSubmenuId: null });
  }

  static resolveMenuItemRole(
    itemType: DropdownMenuItem["type"],
  ): "menuitem" | "menuitemcheckbox" | "menuitemradio" {
    if (itemType === "checkbox") {
      return "menuitemcheckbox";
    }
    if (itemType === "radio") {
      return "menuitemradio";
    }
    return "menuitem";
  }

  setActiveFocusableIndex(index: number): void {
    this.updateState((prev) =>
      prev.activeFocusableIndex === index ? prev : { ...prev, activeFocusableIndex: index },
    );
  }

  setOpenSubmenuId(submenuId: string | null): void {
    this.updateState((prev) =>
      prev.openSubmenuId === submenuId ? prev : { ...prev, openSubmenuId: submenuId },
    );
  }
}
