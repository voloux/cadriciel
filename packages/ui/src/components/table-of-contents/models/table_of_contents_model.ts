import { BaseModel } from "@voloux/ui/core";

import type { TableOfContentsItem } from "../types/table_of_contents_item.js";
import type { TableOfContentsModelOptions } from "../types/table_of_contents_model_options.js";
import type { TableOfContentsState } from "../types/table_of_contents_state.js";

export class TableOfContentsModel extends BaseModel<TableOfContentsState> {
  #items: readonly TableOfContentsItem[];
  #activeId: string | undefined;
  #isCompact: boolean;

  constructor(options: TableOfContentsModelOptions) {
    const activeIndex = TableOfContentsModel.#resolveActiveIndex(options.items, options.activeId);
    super({
      expanded: TableOfContentsModel.#isExpandedAtFirst(options),
      hoveredId: null,
      activeIndex,
      activeItem: activeIndex >= 0 ? options.items[activeIndex] : undefined,
    });
    this.#items = options.items;
    this.#activeId = options.activeId;
    this.#isCompact = options.compact === true;
  }

  static #isExpandedAtFirst(options: TableOfContentsModelOptions): boolean {
    return options.defaultExpanded ?? options.compact !== true;
  }

  static #resolveActiveIndex(
    items: readonly TableOfContentsItem[],
    activeId: string | undefined,
  ): number {
    if (activeId === undefined) {
      return -1;
    }
    for (let index = 0; index < items.length; index += 1) {
      const candidate = items[index];
      if (candidate?.id === activeId) {
        return index;
      }
    }
    return -1;
  }

  syncOptions(options: TableOfContentsModelOptions): void {
    const isCompact = options.compact === true;
    const hasNewMode = this.#isCompact !== isCompact;
    if (!hasNewMode && this.#items === options.items && this.#activeId === options.activeId) {
      return;
    }
    this.#items = options.items;
    this.#activeId = options.activeId;
    this.#isCompact = isCompact;
    const activeIndex = TableOfContentsModel.#resolveActiveIndex(options.items, options.activeId);
    const activeItem = activeIndex >= 0 ? options.items[activeIndex] : undefined;
    this.syncStateSilent((prev) => ({
      ...prev,
      activeIndex,
      activeItem,
      expanded: hasNewMode ? TableOfContentsModel.#isExpandedAtFirst(options) : prev.expanded,
    }));
  }

  toggleExpanded(): void {
    this.updateState((prev) => ({ ...prev, expanded: !prev.expanded }));
  }

  setHoveredId(hoveredId: string | null): void {
    this.updateState((prev) => (prev.hoveredId === hoveredId ? prev : { ...prev, hoveredId }));
  }

  clearHoveredId(itemId: string): void {
    this.updateState((prev) => (prev.hoveredId === itemId ? { ...prev, hoveredId: null } : prev));
  }
}
