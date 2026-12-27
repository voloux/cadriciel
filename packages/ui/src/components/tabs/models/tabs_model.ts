import { BaseModel, SelectionModel } from "@voloux/ui/core";

import { reorderTabValues } from "../utils/reorder_tab_values.js";

import type { TabItemDescriptor } from "../types/tab_item_descriptor.js";
import type { TabsDragVisual } from "../types/tabs_drag_visual.js";
import type { TabsModelOptions } from "../types/tabs_model_options.js";
import type { TabsPanelDirection } from "../types/tabs_panel_direction.js";
import type { TabsState } from "../types/tabs_state.js";

export class TabsModel extends BaseModel<TabsState> {
  #items: readonly TabItemDescriptor[];
  #localOrder: readonly string[] | null = null;
  #controlledValue: string | undefined;
  #selectionModel: SelectionModel;

  constructor(options: TabsModelOptions) {
    const orderedDescriptors = TabsModel.#orderDescriptors(options.items, null);
    const orderedValues = orderedDescriptors.map((item) => item.value);
    const firstEnabled = orderedDescriptors.find((item) => item.disabled !== true);
    const initialUncontrolled = options.defaultValue ?? firstEnabled?.value;
    const selectionModel = new SelectionModel({
      mode: "single",
      items: orderedValues,
      initialSelected: initialUncontrolled !== undefined ? [initialUncontrolled] : [],
    });
    const activeValue = options.value ?? selectionModel.getSelectedIds()[0] ?? initialUncontrolled;
    const activeIndex = activeValue !== undefined ? orderedValues.indexOf(activeValue) : -1;
    const firstEnabledIndex = orderedDescriptors.findIndex((item) => item.disabled !== true);
    const disabledIndices = TabsModel.#collectDisabledIndices(orderedDescriptors);

    super({
      orderedValues,
      activeValue,
      activeIndex,
      firstEnabledIndex,
      disabledIndices,
      hoveredValue: null,
      dragVisual: null,
      panelDirection: "none",
    });

    this.#items = options.items;
    this.#controlledValue = options.value;
    this.#selectionModel = selectionModel;
  }

  static #orderDescriptors(
    items: readonly TabItemDescriptor[],
    localOrder: readonly string[] | null,
  ): readonly TabItemDescriptor[] {
    if (localOrder === null) {
      return items;
    }
    const itemByValue = new Map<string, TabItemDescriptor>();
    for (const item of items) {
      itemByValue.set(item.value, item);
    }
    const next: TabItemDescriptor[] = [];
    for (const val of localOrder) {
      const found = itemByValue.get(val);
      if (found !== undefined) {
        next.push(found);
        itemByValue.delete(val);
      }
    }
    for (const remaining of itemByValue.values()) {
      next.push(remaining);
    }
    return next;
  }

  static #collectDisabledIndices(items: readonly TabItemDescriptor[]): readonly number[] {
    const indices: number[] = [];
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (item?.disabled === true) {
        indices.push(i);
      }
    }
    return indices;
  }

  static #sameStringArray(left: readonly string[], right: readonly string[]): boolean {
    if (left.length !== right.length) {
      return false;
    }
    for (let i = 0; i < left.length; i += 1) {
      if (left[i] !== right[i]) {
        return false;
      }
    }
    return true;
  }

  static #sameNumberArray(left: readonly number[], right: readonly number[]): boolean {
    if (left.length !== right.length) {
      return false;
    }
    for (let i = 0; i < left.length; i += 1) {
      if (left[i] !== right[i]) {
        return false;
      }
    }
    return true;
  }

  /** The selected tab or, once it is removed, the nearest one after or before it. */
  static #findRemaining(
    selected: string,
    previousValues: readonly string[],
    items: readonly TabItemDescriptor[],
  ): string | undefined {
    const isAvailable = (value: string): boolean =>
      items.some((item) => item.value === value && (value === selected || item.disabled !== true));
    const position = previousValues.indexOf(selected);
    return (
      previousValues.slice(position).find(isAvailable) ??
      previousValues.slice(0, position).findLast(isAvailable)
    );
  }

  static #resolvePanelDirection(
    prevIndex: number,
    nextIndex: number,
    prevDirection: TabsPanelDirection,
  ): TabsPanelDirection {
    if (prevIndex === nextIndex) {
      return prevDirection;
    }
    if (prevIndex >= 0 && nextIndex >= 0) {
      return nextIndex > prevIndex ? "left" : "right";
    }
    return "none";
  }

  getSelectionModel(): SelectionModel {
    return this.#selectionModel;
  }

  isControlled(): boolean {
    return this.#controlledValue !== undefined;
  }

  getOrderedDescriptors(): readonly TabItemDescriptor[] {
    return TabsModel.#orderDescriptors(this.#items, this.#localOrder);
  }

  isValueDisabled(value: string): boolean {
    const found = this.#items.find((item) => item.value === value);
    return found === undefined || found.disabled === true;
  }

  syncOptions(options: TabsModelOptions): void {
    this.#items = options.items;
    this.#controlledValue = options.value;

    const orderedDescriptors = TabsModel.#orderDescriptors(this.#items, this.#localOrder);
    const orderedValues = orderedDescriptors.map((item) => item.value);
    const prevState = this.getState();

    if (!TabsModel.#sameStringArray(prevState.orderedValues, orderedValues)) {
      const selected = this.#selectionModel.getSelectedIds()[0];
      const nextSelected =
        (selected === undefined
          ? options.defaultValue
          : TabsModel.#findRemaining(selected, prevState.orderedValues, orderedDescriptors)) ??
        orderedDescriptors.find((item) => item.disabled !== true)?.value;
      this.#selectionModel = new SelectionModel({
        mode: "single",
        items: orderedValues,
        initialSelected: nextSelected !== undefined ? [nextSelected] : [],
      });
    }

    const uncontrolledValue = this.#selectionModel.getSelectedIds()[0];
    const activeValue = this.#controlledValue ?? uncontrolledValue;
    const activeIndex = activeValue !== undefined ? orderedValues.indexOf(activeValue) : -1;
    const firstEnabledIndex = orderedDescriptors.findIndex((item) => item.disabled !== true);
    const disabledIndices = TabsModel.#collectDisabledIndices(orderedDescriptors);
    const panelDirection = TabsModel.#resolvePanelDirection(
      prevState.activeIndex,
      activeIndex,
      prevState.panelDirection,
    );

    this.syncStateSilent((prev) => {
      if (
        TabsModel.#sameStringArray(prev.orderedValues, orderedValues) &&
        prev.activeValue === activeValue &&
        prev.activeIndex === activeIndex &&
        prev.firstEnabledIndex === firstEnabledIndex &&
        TabsModel.#sameNumberArray(prev.disabledIndices, disabledIndices) &&
        prev.panelDirection === panelDirection
      ) {
        return prev;
      }
      return {
        ...prev,
        orderedValues,
        activeValue,
        activeIndex,
        firstEnabledIndex,
        disabledIndices,
        panelDirection,
      };
    });
  }

  selectTab(value: string): boolean {
    if (this.isValueDisabled(value)) {
      return false;
    }
    if (!this.isControlled()) {
      this.#selectionModel.select(value);
      this.#commitDerivedState();
    }
    return true;
  }

  setHoveredValue(value: string | null): void {
    this.updateState((prev) =>
      prev.hoveredValue === value ? prev : { ...prev, hoveredValue: value },
    );
  }

  clearHoveredValue(value: string): void {
    this.updateState((prev) =>
      prev.hoveredValue === value ? { ...prev, hoveredValue: null } : prev,
    );
  }

  setDragVisual(visual: TabsDragVisual | null): void {
    this.updateState((prev) => {
      if (
        prev.dragVisual === visual ||
        (prev.dragVisual !== null &&
          visual !== null &&
          prev.dragVisual.draggingValue === visual.draggingValue &&
          prev.dragVisual.overIndex === visual.overIndex)
      ) {
        return prev;
      }
      return { ...prev, dragVisual: visual };
    });
  }

  reorderByIndex(fromIndex: number, toIndex: number): readonly string[] | null {
    if (fromIndex === toIndex) {
      return null;
    }
    const currentValues = this.getState().orderedValues;
    const nextOrder = reorderTabValues(currentValues, fromIndex, toIndex);
    if (TabsModel.#sameStringArray(currentValues, nextOrder)) {
      return null;
    }
    this.#localOrder = nextOrder;
    const preserved = this.#selectionModel.getSelectedIds()[0];
    this.#selectionModel = new SelectionModel({
      mode: "single",
      items: nextOrder,
      initialSelected: preserved !== undefined ? [preserved] : [],
    });
    this.#commitDerivedState();
    return nextOrder;
  }

  #commitDerivedState(): void {
    const orderedDescriptors = TabsModel.#orderDescriptors(this.#items, this.#localOrder);
    const orderedValues = orderedDescriptors.map((item) => item.value);
    const uncontrolledValue = this.#selectionModel.getSelectedIds()[0];
    const activeValue = this.#controlledValue ?? uncontrolledValue;
    const activeIndex = activeValue !== undefined ? orderedValues.indexOf(activeValue) : -1;
    const firstEnabledIndex = orderedDescriptors.findIndex((item) => item.disabled !== true);
    const disabledIndices = TabsModel.#collectDisabledIndices(orderedDescriptors);

    this.updateState((prev) => {
      const panelDirection = TabsModel.#resolvePanelDirection(
        prev.activeIndex,
        activeIndex,
        prev.panelDirection,
      );
      return {
        ...prev,
        orderedValues,
        activeValue,
        activeIndex,
        firstEnabledIndex,
        disabledIndices,
        panelDirection,
      };
    });
  }
}
