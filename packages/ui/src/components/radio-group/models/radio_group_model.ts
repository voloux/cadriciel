import { BaseModel, SelectionModel } from "@voloux/ui/core";

import type { RadioGroupOptionDescriptor } from "../types/radio_group_option_descriptor.js";
import type { RadioGroupState } from "../types/radio_group_state.js";

export class RadioGroupModel extends BaseModel<RadioGroupState> {
  #options: readonly RadioGroupOptionDescriptor[];
  #controlled: boolean;
  #selectionModel: SelectionModel;

  constructor(options: {
    readonly options: readonly RadioGroupOptionDescriptor[];
    readonly initialValue?: string | undefined;
    readonly controlled?: boolean | undefined;
    readonly disabled?: boolean | undefined;
  }) {
    const disabled = options.disabled === true;
    const selectionModel = new SelectionModel({
      mode: "single",
      items: options.options.map((item) => item.value),
      initialSelected: options.initialValue !== undefined ? [options.initialValue] : [],
    });
    const selectedValue = options.initialValue ?? selectionModel.getSelectedIds()[0];
    const derived = RadioGroupModel.#deriveIndices(options.options, selectedValue, disabled);

    super({
      selectedValue,
      selectedIndex: derived.selectedIndex,
      firstEnabledIndex: derived.firstEnabledIndex,
      activeTabIndex: derived.activeTabIndex,
      disabledIndices: derived.disabledIndices,
      hoveredIndex: null,
      pressedIndex: null,
      focusedIndex: null,
      disabled,
    });
    this.#options = options.options;
    this.#controlled = options.controlled === true;
    this.#selectionModel = selectionModel;
  }

  static #deriveIndices(
    options: readonly RadioGroupOptionDescriptor[],
    selectedValue: string | undefined,
    groupDisabled: boolean,
  ): {
    readonly selectedIndex: number;
    readonly firstEnabledIndex: number;
    readonly activeTabIndex: number;
    readonly disabledIndices: readonly number[];
  } {
    const disabledIndices: number[] = [];
    for (let i = 0; i < options.length; i += 1) {
      const opt = options[i];
      if (groupDisabled || opt?.disabled === true) {
        disabledIndices.push(i);
      }
    }
    const selectedIndex =
      selectedValue === undefined ? -1 : options.findIndex((opt) => opt.value === selectedValue);
    let firstEnabledIndex = -1;
    for (let i = 0; i < options.length; i += 1) {
      if (!disabledIndices.includes(i)) {
        firstEnabledIndex = i;
        break;
      }
    }
    const activeTabIndex =
      selectedIndex >= 0 && !disabledIndices.includes(selectedIndex)
        ? selectedIndex
        : firstEnabledIndex;
    return { selectedIndex, firstEnabledIndex, activeTabIndex, disabledIndices };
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

  getOptions(): readonly RadioGroupOptionDescriptor[] {
    return this.#options;
  }

  syncExternal(options: {
    readonly options: readonly RadioGroupOptionDescriptor[];
    readonly controlled: boolean;
    readonly value?: string | undefined;
    readonly disabled?: boolean | undefined;
  }): void {
    this.#options = options.options;
    this.#controlled = options.controlled;
    const disabled = options.disabled === true;
    const prevSelected = this.getState().selectedValue;
    const nextSelected = options.controlled ? options.value : prevSelected;

    this.#selectionModel = new SelectionModel({
      mode: "single",
      items: options.options.map((item) => item.value),
      initialSelected: nextSelected !== undefined ? [nextSelected] : [],
    });

    const derived = RadioGroupModel.#deriveIndices(options.options, nextSelected, disabled);

    this.syncStateSilent((prev) => {
      if (
        prev.selectedValue === nextSelected &&
        prev.selectedIndex === derived.selectedIndex &&
        prev.firstEnabledIndex === derived.firstEnabledIndex &&
        prev.activeTabIndex === derived.activeTabIndex &&
        prev.disabled === disabled &&
        RadioGroupModel.#sameNumberArray(prev.disabledIndices, derived.disabledIndices)
      ) {
        return prev;
      }
      return {
        ...prev,
        selectedValue: nextSelected,
        selectedIndex: derived.selectedIndex,
        firstEnabledIndex: derived.firstEnabledIndex,
        activeTabIndex: derived.activeTabIndex,
        disabledIndices: derived.disabledIndices,
        disabled,
      };
    });
  }

  selectOption(optionValue: string): boolean {
    const state = this.getState();
    if (state.disabled) {
      return false;
    }
    const option = this.#options.find((item) => item.value === optionValue);
    if (option === undefined || option.disabled === true) {
      return false;
    }
    if (!this.#controlled) {
      this.#selectionModel.select(optionValue);
      const derived = RadioGroupModel.#deriveIndices(this.#options, optionValue, state.disabled);
      this.updateState((prev) => ({
        ...prev,
        selectedValue: optionValue,
        selectedIndex: derived.selectedIndex,
        firstEnabledIndex: derived.firstEnabledIndex,
        activeTabIndex: derived.activeTabIndex,
        disabledIndices: derived.disabledIndices,
      }));
    }
    return true;
  }

  setHoveredIndex(index: number | null): void {
    this.updateState((prev) =>
      prev.hoveredIndex === index ? prev : { ...prev, hoveredIndex: index },
    );
  }

  clearHoveredIndex(index: number): void {
    this.updateState((prev) =>
      prev.hoveredIndex === index ? { ...prev, hoveredIndex: null } : prev,
    );
  }

  setPressedIndex(index: number | null): void {
    this.updateState((prev) =>
      prev.pressedIndex === index ? prev : { ...prev, pressedIndex: index },
    );
  }

  clearPressedIndex(index: number): void {
    this.updateState((prev) =>
      prev.pressedIndex === index ? { ...prev, pressedIndex: null } : prev,
    );
  }

  setFocusedIndex(index: number | null): void {
    this.updateState((prev) =>
      prev.focusedIndex === index ? prev : { ...prev, focusedIndex: index },
    );
  }

  clearFocusedIndex(index: number): void {
    this.updateState((prev) =>
      prev.focusedIndex === index ? { ...prev, focusedIndex: null } : prev,
    );
  }
}
