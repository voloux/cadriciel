import { BaseModel } from "@voloux/ui/core";

import type { NotificationRowState } from "../types/notification_row_state.js";

export class NotificationRowModel extends BaseModel<NotificationRowState> {
  constructor() {
    super({ archiving: false, rowHovered: false, actionFocused: false, hoveredButton: null });
  }

  markArchiving(): void {
    const current = this.getState();
    if (current.archiving) {
      return;
    }
    this.setState({ ...current, archiving: true });
  }

  clearArchiving(): void {
    const current = this.getState();
    if (current.archiving) {
      this.setState({ ...current, archiving: false });
    }
  }

  setRowHovered(rowHovered: boolean): void {
    const current = this.getState();
    if (current.rowHovered === rowHovered) {
      return;
    }
    this.setState({ ...current, rowHovered });
  }

  setActionFocused(actionFocused: boolean): void {
    const current = this.getState();
    if (current.actionFocused === actionFocused) {
      return;
    }
    this.setState({ ...current, actionFocused });
  }

  setHoveredButton(hoveredButton: "read" | "archive" | null): void {
    const current = this.getState();
    if (current.hoveredButton === hoveredButton) {
      return;
    }
    this.setState({ ...current, hoveredButton });
  }

  shouldShowRowActions(): boolean {
    const current = this.getState();
    return current.rowHovered || current.actionFocused;
  }
}
