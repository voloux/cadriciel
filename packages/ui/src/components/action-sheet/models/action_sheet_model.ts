import { DisclosureModel } from "@voloux/ui/core";

import type { ActionSheetAction } from "../types/action_sheet_action.js";

export class ActionSheetModel extends DisclosureModel {
  static readonly SHEET_ID = "action-sheet";
  static readonly CANCEL_ROW_ID = "__cancel__";

  constructor(initialOpen = false) {
    super({
      mode: "single",
      collapsible: true,
      initialOpenIds: initialOpen ? [ActionSheetModel.SHEET_ID] : [],
    });
  }

  static partitionActions(actions: readonly ActionSheetAction[]): {
    readonly standardActions: readonly ActionSheetAction[];
    readonly destructiveActions: readonly ActionSheetAction[];
    readonly focusableRowIds: readonly string[];
  } {
    const standardActions = actions.filter((action) => action.tone !== "destructive");
    const destructiveActions = actions.filter((action) => action.tone === "destructive");
    const focusableRowIds = [
      ...standardActions.filter((action) => action.disabled !== true).map((action) => action.id),
      ...destructiveActions.filter((action) => action.disabled !== true).map((action) => action.id),
      ActionSheetModel.CANCEL_ROW_ID,
    ];
    return { standardActions, destructiveActions, focusableRowIds };
  }

  static resolveNextFocusRowId(
    focusableRowIds: readonly string[],
    currentFocusedId: string | null,
    key: string,
  ): string | null {
    if (focusableRowIds.length === 0) {
      return null;
    }
    const currentIdx = currentFocusedId !== null ? focusableRowIds.indexOf(currentFocusedId) : -1;
    let nextIdx: number | null = null;
    if (key === "ArrowDown") {
      nextIdx = currentIdx < 0 ? 0 : (currentIdx + 1) % focusableRowIds.length;
    } else if (key === "ArrowUp") {
      nextIdx =
        currentIdx <= 0 ? focusableRowIds.length - 1 : (currentIdx - 1) % focusableRowIds.length;
    } else if (key === "Home") {
      nextIdx = 0;
    } else if (key === "End") {
      nextIdx = focusableRowIds.length - 1;
    }
    if (nextIdx === null) {
      return null;
    }
    return focusableRowIds[nextIdx] ?? null;
  }

  isSheetOpen(): boolean {
    return this.isOpen(ActionSheetModel.SHEET_ID);
  }

  syncOpen(open: boolean): void {
    this.syncStateSilent((prev) => {
      const currentlyOpen = prev.openIds.includes(ActionSheetModel.SHEET_ID);
      if (currentlyOpen === open) {
        return prev;
      }
      return { ...prev, openIds: open ? [ActionSheetModel.SHEET_ID] : [] };
    });
  }
}
