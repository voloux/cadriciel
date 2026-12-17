import { BaseModel } from "@voloux/ui/core";

import type { ElectronContextMenuItem } from "@voloux/ui/core";

import type { ContextMenuActionMeta } from "../types/context_menu_action_meta.js";
import type { ContextMenuItem } from "../types/context_menu_item.js";
import type { ContextMenuState } from "../types/context_menu_state.js";

export class ContextMenuModel extends BaseModel<ContextMenuState> {
  constructor(initialOpen = false) {
    super({ open: initialOpen, anchorX: 0, anchorY: 0, activeFocusableIndex: 0 });
  }

  static buildActionMeta(items: readonly ContextMenuItem[]): ContextMenuActionMeta {
    const itemToFocusable = new Map<number, number>();
    const focusableToItem: number[] = [];
    const disabledIndices: number[] = [];

    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (item === undefined) {
        continue;
      }
      const itemType = item.type ?? "action";
      if (itemType === "header" || itemType === "separator") {
        continue;
      }
      const focusableIdx = focusableToItem.length;
      itemToFocusable.set(index, focusableIdx);
      focusableToItem.push(index);
      if (item.disabled === true) {
        disabledIndices.push(focusableIdx);
      }
    }

    return { itemToFocusable, focusableToItem, disabledIndices };
  }

  static toElectronMenuItems(
    items: readonly ContextMenuItem[],
  ): readonly ElectronContextMenuItem[] {
    return items.map((item) => {
      const itemType = item.type ?? "action";
      if (itemType === "separator") {
        return { id: item.id, label: "", separator: true };
      }
      if (itemType === "header") {
        return { id: item.id, label: item.label ?? "", disabled: true };
      }
      return { id: item.id, label: item.label ?? item.id, disabled: item.disabled === true };
    });
  }

  syncControlledOpen(controlledOpen: boolean | undefined): void {
    if (controlledOpen === undefined) {
      return;
    }
    this.syncStateSilent((prev) =>
      prev.open === controlledOpen ? prev : { ...prev, open: controlledOpen },
    );
  }

  setOpen(open: boolean): void {
    this.updateState((prev) => (prev.open === open ? prev : { ...prev, open }));
  }

  setAnchorPoint(x: number, y: number): void {
    this.updateState((prev) =>
      prev.anchorX === x && prev.anchorY === y ? prev : { ...prev, anchorX: x, anchorY: y },
    );
  }

  setActiveFocusableIndex(index: number): void {
    this.updateState((prev) =>
      prev.activeFocusableIndex === index ? prev : { ...prev, activeFocusableIndex: index },
    );
  }
}
