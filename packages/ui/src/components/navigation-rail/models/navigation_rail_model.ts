import { BaseModel } from "@voloux/ui/core";

import type { NavigationRailItem } from "../types/navigation_rail_item.js";
import type { NavigationRailModelOptions } from "../types/navigation_rail_model_options.js";
import type { NavigationRailState } from "../types/navigation_rail_state.js";

export class NavigationRailModel extends BaseModel<NavigationRailState> {
  #items: readonly NavigationRailItem[];
  #isControlledExpanded: boolean;
  #controlledExpanded: boolean | undefined;
  #uncontrolledExpanded: boolean;

  constructor(options: NavigationRailModelOptions) {
    const isControlledExpanded = options.expanded !== undefined;
    const uncontrolledExpanded = options.defaultExpanded === true;
    const expanded = isControlledExpanded ? options.expanded : uncontrolledExpanded;
    super({
      activeId: options.activeId,
      activeIndex: options.items.findIndex((item) => item.id === options.activeId),
      firstEnabledIndex: options.items.findIndex((item) => item.disabled !== true),
      disabledIndices: NavigationRailModel.#collectDisabledIndices(options.items),
      expanded,
      pressedId: null,
    });
    this.#items = options.items;
    this.#isControlledExpanded = isControlledExpanded;
    this.#controlledExpanded = options.expanded;
    this.#uncontrolledExpanded = uncontrolledExpanded;
  }

  static #collectDisabledIndices(items: readonly NavigationRailItem[]): readonly number[] {
    const indices: number[] = [];
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (item?.disabled === true) {
        indices.push(i);
      }
    }
    return indices;
  }

  getItems(): readonly NavigationRailItem[] {
    return this.#items;
  }

  isControlledExpanded(): boolean {
    return this.#isControlledExpanded;
  }

  syncOptions(options: NavigationRailModelOptions): void {
    const prev = this.getState();
    this.#isControlledExpanded = options.expanded !== undefined;
    this.#controlledExpanded = options.expanded;
    const expanded = this.#isControlledExpanded
      ? this.#controlledExpanded === true
      : this.#uncontrolledExpanded;
    const itemsChanged = this.#items !== options.items;
    if (!itemsChanged && prev.activeId === options.activeId && prev.expanded === expanded) {
      return;
    }
    this.#items = options.items;
    const activeIndex = options.items.findIndex((item) => item.id === options.activeId);
    const firstEnabledIndex = itemsChanged
      ? options.items.findIndex((item) => item.disabled !== true)
      : prev.firstEnabledIndex;
    const disabledIndices = itemsChanged
      ? NavigationRailModel.#collectDisabledIndices(options.items)
      : prev.disabledIndices;
    this.syncStateSilent((current) => ({
      ...current,
      activeId: options.activeId,
      activeIndex,
      firstEnabledIndex,
      disabledIndices,
      expanded,
    }));
  }

  setExpanded(nextExpanded: boolean): boolean {
    if (nextExpanded === this.getState().expanded) {
      return false;
    }
    if (!this.#isControlledExpanded) {
      this.#uncontrolledExpanded = nextExpanded;
    }
    const resolved = this.#isControlledExpanded
      ? this.#controlledExpanded === true
      : this.#uncontrolledExpanded;
    this.updateState((prev) =>
      prev.expanded === resolved ? prev : { ...prev, expanded: resolved },
    );
    return true;
  }

  setPressedId(pressedId: string | null): void {
    this.updateState((prev) => (prev.pressedId === pressedId ? prev : { ...prev, pressedId }));
  }

  clearPressedId(itemId: string): void {
    this.updateState((prev) => (prev.pressedId === itemId ? { ...prev, pressedId: null } : prev));
  }
}
