import { BaseModel, SelectionModel } from "@voloux/ui/core";

import type { SegmentedControlOptionDescriptor } from "../types/segmented_control_option_descriptor.js";
import type { SegmentedControlState } from "../types/segmented_control_state.js";

export class SegmentedControlModel extends BaseModel<SegmentedControlState> {
  #options: readonly SegmentedControlOptionDescriptor[];
  #controlled: boolean;
  #selectionModel: SelectionModel;

  constructor(options: {
    readonly options: readonly SegmentedControlOptionDescriptor[];
    readonly initialValue?: string | undefined;
    readonly defaultValue?: string | undefined;
    readonly controlled?: boolean | undefined;
    readonly disabled?: boolean | undefined;
  }) {
    const disabled = options.disabled === true;
    const firstEnabled = options.options.find((opt) => opt.disabled !== true);
    const resolvedInitial = options.initialValue ?? options.defaultValue ?? firstEnabled?.value;
    const selectionModel = new SelectionModel({
      mode: "single",
      items: options.options.map((item) => item.value),
      initialSelected: resolvedInitial !== undefined ? [resolvedInitial] : [],
    });
    const selectedValue = resolvedInitial ?? selectionModel.getSelectedIds()[0];
    const derived = SegmentedControlModel.#deriveIndices(options.options, selectedValue, disabled);

    super({
      selectedValue,
      selectedIndex: derived.selectedIndex,
      tabTargetIndex: derived.tabTargetIndex,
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
    options: readonly SegmentedControlOptionDescriptor[],
    selectedValue: string | undefined,
    groupDisabled: boolean,
  ): {
    readonly selectedIndex: number;
    readonly tabTargetIndex: number;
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
    let tabTargetIndex = -1;
    if (selectedIndex >= 0 && !disabledIndices.includes(selectedIndex)) {
      tabTargetIndex = selectedIndex;
    } else {
      for (let i = 0; i < options.length; i += 1) {
        if (!disabledIndices.includes(i)) {
          tabTargetIndex = i;
          break;
        }
      }
    }
    return { selectedIndex, tabTargetIndex, disabledIndices };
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

  getOptions(): readonly SegmentedControlOptionDescriptor[] {
    return this.#options;
  }

  syncExternal(options: {
    readonly options: readonly SegmentedControlOptionDescriptor[];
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

    const derived = SegmentedControlModel.#deriveIndices(options.options, nextSelected, disabled);

    this.syncStateSilent((prev) => {
      if (
        prev.selectedValue === nextSelected &&
        prev.selectedIndex === derived.selectedIndex &&
        prev.tabTargetIndex === derived.tabTargetIndex &&
        prev.disabled === disabled &&
        SegmentedControlModel.#sameNumberArray(prev.disabledIndices, derived.disabledIndices)
      ) {
        return prev;
      }
      return {
        ...prev,
        selectedValue: nextSelected,
        selectedIndex: derived.selectedIndex,
        tabTargetIndex: derived.tabTargetIndex,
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
      const derived = SegmentedControlModel.#deriveIndices(
        this.#options,
        optionValue,
        state.disabled,
      );
      this.updateState((prev) => ({
        ...prev,
        selectedValue: optionValue,
        selectedIndex: derived.selectedIndex,
        tabTargetIndex: derived.tabTargetIndex,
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
