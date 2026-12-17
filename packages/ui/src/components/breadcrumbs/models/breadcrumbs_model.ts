import { BaseModel } from "@voloux/ui/core";

import { defaultEllipsisRect } from "../constants/default_ellipsis_rect.js";
import { defaultMenuRect } from "../constants/default_menu_rect.js";

import type { BoundingRect } from "@voloux/ui/core";

import type { BreadcrumbItem } from "../types/breadcrumb_item.js";
import type { BreadcrumbsModelOptions } from "../types/breadcrumbs_model_options.js";
import type { BreadcrumbsState } from "../types/breadcrumbs_state.js";

export class BreadcrumbsModel extends BaseModel<BreadcrumbsState> {
  static readonly #emptyItems: readonly BreadcrumbItem[] = [];
  #items: readonly BreadcrumbItem[];
  #maxItems: number | undefined;
  #itemsBeforeCollapse: number | undefined;
  #itemsAfterCollapse: number | undefined;

  constructor(options: BreadcrumbsModelOptions) {
    const partitioned = BreadcrumbsModel.#partitionItems(options);
    super({
      menuOpen: false,
      hoveredKey: null,
      ellipsisHovered: false,
      hoveredHiddenKey: null,
      focusedHiddenIndex: 0,
      anchorRect: defaultEllipsisRect,
      floatingRect: defaultMenuRect,
      leadingItems: partitioned.leadingItems,
      hiddenItems: partitioned.hiddenItems,
      trailingItems: partitioned.trailingItems,
    });
    this.#items = options.items;
    this.#maxItems = options.maxItems;
    this.#itemsBeforeCollapse = options.itemsBeforeCollapse;
    this.#itemsAfterCollapse = options.itemsAfterCollapse;
  }

  static #partitionItems(options: BreadcrumbsModelOptions): {
    readonly leadingItems: readonly BreadcrumbItem[];
    readonly hiddenItems: readonly BreadcrumbItem[];
    readonly trailingItems: readonly BreadcrumbItem[];
  } {
    if (
      options.maxItems === undefined ||
      options.maxItems < 2 ||
      options.items.length <= options.maxItems
    ) {
      return {
        leadingItems: options.items,
        hiddenItems: BreadcrumbsModel.#emptyItems,
        trailingItems: BreadcrumbsModel.#emptyItems,
      };
    }
    const beforeCount = Math.max(1, options.itemsBeforeCollapse ?? 1);
    const defaultAfter = Math.max(1, options.maxItems - beforeCount - 1);
    const afterCount = Math.max(1, options.itemsAfterCollapse ?? defaultAfter);
    const totalVisible = beforeCount + afterCount;

    if (totalVisible >= options.items.length) {
      return {
        leadingItems: options.items,
        hiddenItems: BreadcrumbsModel.#emptyItems,
        trailingItems: BreadcrumbsModel.#emptyItems,
      };
    }

    const startSplit = beforeCount;
    const endSplit = options.items.length - afterCount;

    return {
      leadingItems: options.items.slice(0, startSplit),
      hiddenItems: options.items.slice(startSplit, endSplit),
      trailingItems: options.items.slice(endSplit),
    };
  }

  syncOptions(options: BreadcrumbsModelOptions): void {
    if (
      this.#items === options.items &&
      this.#maxItems === options.maxItems &&
      this.#itemsBeforeCollapse === options.itemsBeforeCollapse &&
      this.#itemsAfterCollapse === options.itemsAfterCollapse
    ) {
      return;
    }
    this.#items = options.items;
    this.#maxItems = options.maxItems;
    this.#itemsBeforeCollapse = options.itemsBeforeCollapse;
    this.#itemsAfterCollapse = options.itemsAfterCollapse;
    const partitioned = BreadcrumbsModel.#partitionItems(options);
    this.syncStateSilent((prev) => ({
      ...prev,
      leadingItems: partitioned.leadingItems,
      hiddenItems: partitioned.hiddenItems,
      trailingItems: partitioned.trailingItems,
    }));
  }

  setMenuOpen(menuOpen: boolean): void {
    this.updateState((prev) => (prev.menuOpen === menuOpen ? prev : { ...prev, menuOpen }));
  }

  toggleMenu(): void {
    this.updateState((prev) => ({ ...prev, focusedHiddenIndex: 0, menuOpen: !prev.menuOpen }));
  }

  setHoveredKey(hoveredKey: string | null): void {
    this.updateState((prev) => (prev.hoveredKey === hoveredKey ? prev : { ...prev, hoveredKey }));
  }

  clearHoveredKey(itemKey: string): void {
    this.updateState((prev) =>
      prev.hoveredKey === itemKey ? { ...prev, hoveredKey: null } : prev,
    );
  }

  setEllipsisHovered(ellipsisHovered: boolean): void {
    this.updateState((prev) =>
      prev.ellipsisHovered === ellipsisHovered ? prev : { ...prev, ellipsisHovered },
    );
  }

  setHoveredHiddenKey(hoveredHiddenKey: string | null): void {
    this.updateState((prev) =>
      prev.hoveredHiddenKey === hoveredHiddenKey ? prev : { ...prev, hoveredHiddenKey },
    );
  }

  clearHoveredHiddenKey(hiddenKey: string): void {
    this.updateState((prev) =>
      prev.hoveredHiddenKey === hiddenKey ? { ...prev, hoveredHiddenKey: null } : prev,
    );
  }

  setFocusedHiddenIndex(focusedHiddenIndex: number): void {
    this.updateState((prev) =>
      prev.focusedHiddenIndex === focusedHiddenIndex ? prev : { ...prev, focusedHiddenIndex },
    );
  }

  setAnchorRect(anchorRect: BoundingRect): void {
    this.updateState((prev) =>
      prev.anchorRect.x === anchorRect.x &&
      prev.anchorRect.y === anchorRect.y &&
      prev.anchorRect.width === anchorRect.width &&
      prev.anchorRect.height === anchorRect.height
        ? prev
        : { ...prev, anchorRect },
    );
  }

  setFloatingRect(floatingRect: BoundingRect): void {
    this.updateState((prev) =>
      prev.floatingRect.x === floatingRect.x &&
      prev.floatingRect.y === floatingRect.y &&
      prev.floatingRect.width === floatingRect.width &&
      prev.floatingRect.height === floatingRect.height
        ? prev
        : { ...prev, floatingRect },
    );
  }
}
