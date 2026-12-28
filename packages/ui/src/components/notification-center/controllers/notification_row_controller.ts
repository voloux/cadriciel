import { BaseController } from "@voloux/ui/core";

import { NotificationRowModel } from "../models/notification_row_model.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { NotificationItem } from "../types/notification_item.js";
import type { NotificationRowState } from "../types/notification_row_state.js";

export class NotificationRowController extends BaseController<
  NotificationRowState,
  NotificationRowModel
> {
  /** How long an archived row stands aside before it comes back, if the app keeps it. */
  static readonly ARCHIVING_MS = 200;

  static create(): NotificationRowController {
    return new NotificationRowController(new NotificationRowModel());
  }

  clearArchiving(): void {
    this.model.clearArchiving();
  }

  setRowHovered(hovered: boolean): void {
    this.model.setRowHovered(hovered);
  }

  setActionFocused(focused: boolean): void {
    this.model.setActionFocused(focused);
  }

  setHoveredButton(button: "read" | "archive" | null): void {
    this.model.setHoveredButton(button);
  }

  shouldShowRowActions(): boolean {
    return this.model.shouldShowRowActions();
  }

  handleSwipeCommit(
    direction: -1 | 1,
    item: NotificationItem,
    callbacks: {
      readonly onMarkRead?: ((id: string) => void) | undefined;
      readonly onArchive?: ((id: string) => void) | undefined;
    },
  ): void {
    if (direction === 1 && !item.read && callbacks.onMarkRead !== undefined) {
      callbacks.onMarkRead(item.id);
    } else if (direction === -1 && callbacks.onArchive !== undefined) {
      this.model.markArchiving();
      callbacks.onArchive(item.id);
    }
  }

  handleSelect(
    item: NotificationItem,
    onSelect: ((item: NotificationItem) => void) | undefined,
    onHaptic?: (event: HapticEvent) => void,
  ): void {
    if (onSelect === undefined) {
      return;
    }
    onHaptic?.("selection");
    onSelect(item);
  }

  handleMarkRead(
    itemId: string,
    onMarkRead: ((id: string) => void) | undefined,
    onHaptic?: (event: HapticEvent) => void,
  ): void {
    onHaptic?.("selection");
    onMarkRead?.(itemId);
  }

  handleArchive(
    itemId: string,
    onArchive: ((id: string) => void) | undefined,
    onHaptic?: (event: HapticEvent) => void,
  ): void {
    onHaptic?.("impactMedium");
    this.model.markArchiving();
    onArchive?.(itemId);
  }
}
