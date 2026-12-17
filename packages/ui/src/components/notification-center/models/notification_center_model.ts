import { BaseModel } from "@voloux/ui/core";

import type { NotificationCenterOptions } from "../types/notification_center_options.js";
import type { NotificationCenterState } from "../types/notification_center_state.js";
import type { NotificationFilter } from "../types/notification_filter.js";
import type { NotificationGroup } from "../types/notification_group.js";
import type { NotificationItem } from "../types/notification_item.js";

export class NotificationCenterModel extends BaseModel<NotificationCenterState> {
  constructor(options: NotificationCenterOptions = {}) {
    super({ internalFilter: options.defaultFilter ?? "all", controlledFilter: options.filter });
  }

  static countUnread(items: readonly NotificationItem[]): number {
    let count = 0;
    for (const item of items) {
      if (!item.read) {
        count += 1;
      }
    }
    return count;
  }

  static filterItems(
    items: readonly NotificationItem[],
    filter: NotificationFilter,
  ): readonly NotificationItem[] {
    if (filter === "unread") {
      return items.filter((item) => !item.read);
    }
    return items;
  }

  static groupItems(items: readonly NotificationItem[]): readonly NotificationGroup[] {
    const groups = new Map<string, NotificationItem[]>();
    for (const item of items) {
      const category =
        item.category !== undefined && item.category.length > 0 ? item.category : "General";
      const existing = groups.get(category);
      if (existing !== undefined) {
        existing.push(item);
      } else {
        groups.set(category, [item]);
      }
    }
    return [...groups.entries()].map(([category, groupItems]) => ({ category, items: groupItems }));
  }

  static resolvePullLabel(refreshing: boolean, isReady: boolean): string {
    if (refreshing) {
      return "Refreshing…";
    }
    if (isReady) {
      return "Release to refresh";
    }
    return "Pull to refresh";
  }

  syncOptions(options: NotificationCenterOptions): void {
    this.syncStateSilent((prev) =>
      prev.controlledFilter === options.filter
        ? prev
        : { ...prev, controlledFilter: options.filter },
    );
  }

  getActiveFilter(): NotificationFilter {
    const current = this.getState();
    return current.controlledFilter ?? current.internalFilter;
  }

  selectFilter(nextFilter: NotificationFilter): void {
    const current = this.getState();
    if (current.controlledFilter === undefined && current.internalFilter !== nextFilter) {
      this.setState({ ...current, internalFilter: nextFilter });
    }
  }
}
