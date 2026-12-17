import { BaseModel } from "@voloux/ui/core";

import type { BottomTabBarModelOptions } from "../types/bottom_tab_bar_model_options.js";
import type { BottomTabBarState } from "../types/bottom_tab_bar_state.js";
import type { BottomTabItem } from "../types/bottom_tab_item.js";

export class BottomTabBarModel extends BaseModel<BottomTabBarState> {
  #items: readonly BottomTabItem[];

  constructor(options: BottomTabBarModelOptions) {
    super({
      activeId: options.activeId,
      activeIndex: options.items.findIndex((item) => item.id === options.activeId),
      firstEnabledIndex: options.items.findIndex((item) => item.disabled !== true),
      disabledIndices: BottomTabBarModel.#collectDisabledIndices(options.items),
      scrubIndicatorX: null,
    });
    this.#items = options.items;
  }

  static #collectDisabledIndices(items: readonly BottomTabItem[]): readonly number[] {
    const indices: number[] = [];
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (item?.disabled === true) {
        indices.push(i);
      }
    }
    return indices;
  }

  getItems(): readonly BottomTabItem[] {
    return this.#items;
  }

  syncOptions(options: BottomTabBarModelOptions): void {
    const prev = this.getState();
    if (this.#items === options.items && prev.activeId === options.activeId) {
      return;
    }
    const itemsChanged = this.#items !== options.items;
    this.#items = options.items;
    const activeIndex = options.items.findIndex((item) => item.id === options.activeId);
    const firstEnabledIndex = itemsChanged
      ? options.items.findIndex((item) => item.disabled !== true)
      : prev.firstEnabledIndex;
    const disabledIndices = itemsChanged
      ? BottomTabBarModel.#collectDisabledIndices(options.items)
      : prev.disabledIndices;
    this.syncStateSilent((current) => ({
      ...current,
      activeId: options.activeId,
      activeIndex,
      firstEnabledIndex,
      disabledIndices,
    }));
  }

  setScrubIndicatorX(scrubIndicatorX: number | null): void {
    this.updateState((prev) =>
      prev.scrubIndicatorX === scrubIndicatorX ? prev : { ...prev, scrubIndicatorX },
    );
  }
}
