import { BaseController, isBrowserShortcut } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { NotificationCenterModel } from "../models/notification_center_model.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { NotificationCenterOptions } from "../types/notification_center_options.js";
import type { NotificationCenterState } from "../types/notification_center_state.js";
import type { NotificationFilter } from "../types/notification_filter.js";
import type { NotificationGroup } from "../types/notification_group.js";
import type { NotificationItem } from "../types/notification_item.js";

export class NotificationCenterController extends BaseController<
  NotificationCenterState,
  NotificationCenterModel
> {
  #listOffsetY = 0;

  static create(options: NotificationCenterOptions = {}): NotificationCenterController {
    return new NotificationCenterController(new NotificationCenterModel(options));
  }

  handleListScroll(offsetY: number): void {
    this.#listOffsetY = offsetY;
  }

  isListAtTop(): boolean {
    return this.#listOffsetY <= 0;
  }

  syncOptions(options: NotificationCenterOptions): void {
    this.model.syncOptions(options);
  }

  getActiveFilter(): NotificationFilter {
    return this.model.getActiveFilter();
  }

  countUnread(items: readonly NotificationItem[]): number {
    return NotificationCenterModel.countUnread(items);
  }

  filterItems(
    items: readonly NotificationItem[],
    filter: NotificationFilter = this.getActiveFilter(),
  ): readonly NotificationItem[] {
    return NotificationCenterModel.filterItems(items, filter);
  }

  groupItems(items: readonly NotificationItem[]): readonly NotificationGroup[] {
    return NotificationCenterModel.groupItems(items);
  }

  resolvePullLabel(refreshing: boolean, isReady: boolean): string {
    return NotificationCenterModel.resolvePullLabel(refreshing, isReady);
  }

  selectFilter(
    nextFilter: NotificationFilter,
    options: {
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
      readonly onFilterChange?: ((filter: NotificationFilter) => void) | undefined;
      readonly onActiveTabElementChange?: ((node: unknown) => void) | undefined;
      readonly tabNode?: unknown;
    },
  ): void {
    const isNew = nextFilter !== this.getActiveFilter();
    this.model.selectFilter(nextFilter);
    if (options.onActiveTabElementChange !== undefined) {
      options.onActiveTabElementChange(options.tabNode ?? null);
    }
    if (isNew) {
      options.onHaptic?.("selection");
      options.onFilterChange?.(nextFilter);
    }
  }

  handleFilterKeyDown(
    event: { readonly key: string; readonly preventDefault: () => void },
    tab: NotificationFilter,
    tabNodes: Readonly<Record<NotificationFilter, unknown>>,
    options: {
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
      readonly onFilterChange?: ((filter: NotificationFilter) => void) | undefined;
      readonly onActiveTabElementChange?: ((node: unknown) => void) | undefined;
    },
  ): void {
    if ((event.key !== "ArrowLeft" && event.key !== "ArrowRight") || isBrowserShortcut(event)) {
      return;
    }
    event.preventDefault();
    const nextTab: NotificationFilter = tab === "all" ? "unread" : "all";
    const nextNode = tabNodes[nextTab];
    this.selectFilter(nextTab, { ...options, tabNode: nextNode });
    DomInteractionController.focusDomElement(nextNode);
  }

  handleMarkAllRead(
    onMarkAllRead: (() => void) | undefined,
    onHaptic?: (event: HapticEvent) => void,
  ): void {
    onHaptic?.("impactLight");
    onMarkAllRead?.();
  }
}
