import { BaseModel, DisclosureModel } from "@voloux/ui/core";

import type { AccordionItemDescriptor } from "../types/accordion_item_descriptor.js";
import type { AccordionModelOptions } from "../types/accordion_model_options.js";
import type { AccordionState } from "../types/accordion_state.js";

export class AccordionModel extends BaseModel<AccordionState> {
  #items: readonly AccordionItemDescriptor[];
  #multiple: boolean;
  #collapsible: boolean;
  #controlledOpenIds: readonly string[] | undefined;
  #disclosureModel: DisclosureModel;

  constructor(options: AccordionModelOptions) {
    const multiple = options.multiple === true;
    const collapsible = options.collapsible ?? true;
    const disclosureModel = new DisclosureModel({
      mode: multiple ? "multiple" : "single",
      collapsible,
      initialOpenIds: options.defaultOpenIds,
    });
    const openIds = options.openIds ?? disclosureModel.getOpenIds();
    const disabledIndices = AccordionModel.#collectDisabledIndices(options.items);

    super({ openIds, disabledIndices, hoveredId: null, pressedId: null, focusedId: null });

    this.#items = options.items;
    this.#multiple = multiple;
    this.#collapsible = collapsible;
    this.#controlledOpenIds = options.openIds;
    this.#disclosureModel = disclosureModel;
  }

  static #collectDisabledIndices(items: readonly AccordionItemDescriptor[]): readonly number[] {
    const indices: number[] = [];
    for (let i = 0; i < items.length; i += 1) {
      if (items[i]?.disabled === true) {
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

  getDisclosureModel(): DisclosureModel {
    return this.#disclosureModel;
  }

  getItemCount(): number {
    return this.#items.length;
  }

  isControlled(): boolean {
    return this.#controlledOpenIds !== undefined;
  }

  isItemDisabled(itemId: string): boolean {
    const found = this.#items.find((item) => item.id === itemId);
    return found === undefined || found.disabled === true;
  }

  syncOptions(options: AccordionModelOptions): void {
    const multiple = options.multiple === true;
    const collapsible = options.collapsible ?? true;
    const modeChanged = multiple !== this.#multiple || collapsible !== this.#collapsible;

    this.#items = options.items;
    this.#multiple = multiple;
    this.#collapsible = collapsible;
    this.#controlledOpenIds = options.openIds;

    if (modeChanged) {
      this.#disclosureModel = new DisclosureModel({
        mode: multiple ? "multiple" : "single",
        collapsible,
        initialOpenIds: this.#disclosureModel.getOpenIds(),
      });
    }

    const openIds = options.openIds ?? this.#disclosureModel.getOpenIds();
    const disabledIndices = AccordionModel.#collectDisabledIndices(options.items);

    this.syncStateSilent((prev) => {
      if (
        AccordionModel.#sameStringArray(prev.openIds, openIds) &&
        AccordionModel.#sameNumberArray(prev.disabledIndices, disabledIndices)
      ) {
        return prev;
      }
      return { ...prev, openIds, disabledIndices };
    });
  }

  toggleItem(itemId: string): readonly string[] | null {
    if (this.isItemDisabled(itemId)) {
      return null;
    }
    if (this.isControlled()) {
      const tempModel = new DisclosureModel({
        mode: this.#multiple ? "multiple" : "single",
        collapsible: this.#collapsible,
        initialOpenIds: this.#controlledOpenIds,
      });
      return tempModel.toggle(itemId);
    }
    const nextOpenIds = this.#disclosureModel.toggle(itemId);
    this.updateState((prev) =>
      AccordionModel.#sameStringArray(prev.openIds, nextOpenIds)
        ? prev
        : { ...prev, openIds: nextOpenIds },
    );
    return nextOpenIds;
  }

  setHoveredId(id: string | null): void {
    this.updateState((prev) => (prev.hoveredId === id ? prev : { ...prev, hoveredId: id }));
  }

  clearHoveredId(id: string): void {
    this.updateState((prev) => {
      const nextHovered = prev.hoveredId === id ? null : prev.hoveredId;
      const nextPressed = prev.pressedId === id ? null : prev.pressedId;
      if (nextHovered === prev.hoveredId && nextPressed === prev.pressedId) {
        return prev;
      }
      return { ...prev, hoveredId: nextHovered, pressedId: nextPressed };
    });
  }

  setPressedId(id: string | null): void {
    this.updateState((prev) => (prev.pressedId === id ? prev : { ...prev, pressedId: id }));
  }

  clearPressedId(id: string): void {
    this.updateState((prev) => (prev.pressedId === id ? { ...prev, pressedId: null } : prev));
  }

  setFocusedId(id: string | null): void {
    this.updateState((prev) => (prev.focusedId === id ? prev : { ...prev, focusedId: id }));
  }

  clearFocusedId(id: string): void {
    this.updateState((prev) => (prev.focusedId === id ? { ...prev, focusedId: null } : prev));
  }
}
