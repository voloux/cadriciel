import { BaseModel, SelectionModel } from "@voloux/ui/core";

import type { CheckboxGroupOptionDescriptor } from "../types/checkbox_group_option_descriptor.js";
import type { CheckboxGroupState } from "../types/checkbox_group_state.js";

export class CheckboxGroupModel extends BaseModel<CheckboxGroupState> {
  #options: readonly CheckboxGroupOptionDescriptor[];
  #controlled: boolean;
  #min: number | undefined;
  #max: number | undefined;

  constructor(options: {
    readonly options: readonly CheckboxGroupOptionDescriptor[];
    readonly initialValues?: readonly string[] | undefined;
    readonly controlled?: boolean | undefined;
    readonly min?: number | undefined;
    readonly max?: number | undefined;
    readonly disabled?: boolean | undefined;
  }) {
    const initialValues = options.initialValues ?? [];
    const selectionModel = CheckboxGroupModel.#createSelectionModel(
      options.options,
      initialValues,
      options.min,
      options.max,
    );
    super({
      values: initialValues,
      selectAllState: selectionModel.getSelectAllState(),
      disabled: options.disabled === true,
    });
    this.#options = options.options;
    this.#controlled = options.controlled === true;
    this.#min = options.min;
    this.#max = options.max;
  }

  static #getEnabledValues(options: readonly CheckboxGroupOptionDescriptor[]): readonly string[] {
    const items: string[] = [];
    for (const option of options) {
      if (option.disabled !== true) {
        items.push(option.value);
      }
    }
    return items;
  }

  /**
   * Values that no press can change: those of disabled options, and those without an option here,
   * such as the ones that a search hides.
   */
  static #getLockedValues(
    options: readonly CheckboxGroupOptionDescriptor[],
    currentValues: readonly string[],
  ): readonly string[] {
    const enabledValues = new Set(CheckboxGroupModel.#getEnabledValues(options));
    return currentValues.filter((value) => !enabledValues.has(value));
  }

  static #createSelectionModel(
    options: readonly CheckboxGroupOptionDescriptor[],
    currentValues: readonly string[],
    min: number | undefined,
    max: number | undefined,
  ): SelectionModel {
    const enabledItems = CheckboxGroupModel.#getEnabledValues(options);
    const lockedCount = CheckboxGroupModel.#getLockedValues(options, currentValues).length;
    const selectedCount = enabledItems.filter((value) => currentValues.includes(value)).length;
    const machineMin = min === undefined ? undefined : Math.max(0, min - lockedCount);
    // A value above the maximum can only shrink, one press at a time.
    const machineMax = max === undefined ? undefined : Math.max(selectedCount, max - lockedCount);
    return new SelectionModel({
      items: enabledItems,
      mode: "multiple",
      initialSelected: currentValues,
      minSelected: machineMin,
      maxSelected: machineMax,
    });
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

  syncExternal(options: {
    readonly options: readonly CheckboxGroupOptionDescriptor[];
    readonly controlled: boolean;
    readonly value?: readonly string[] | undefined;
    readonly min?: number | undefined;
    readonly max?: number | undefined;
    readonly disabled?: boolean | undefined;
  }): void {
    this.#options = options.options;
    this.#controlled = options.controlled;
    this.#min = options.min;
    this.#max = options.max;
    const disabled = options.disabled === true;

    this.syncStateSilent((prev) => {
      const nextValues =
        options.controlled && options.value !== undefined ? options.value : prev.values;
      const selectionModel = CheckboxGroupModel.#createSelectionModel(
        this.#options,
        nextValues,
        this.#min,
        this.#max,
      );
      const nextSelectAll = selectionModel.getSelectAllState();
      if (
        CheckboxGroupModel.#sameStringArray(prev.values, nextValues) &&
        prev.selectAllState === nextSelectAll &&
        prev.disabled === disabled
      ) {
        return prev;
      }
      return { values: nextValues, selectAllState: nextSelectAll, disabled };
    });
  }

  createSelectionModel(): SelectionModel {
    const state = this.getState();
    return CheckboxGroupModel.#createSelectionModel(
      this.#options,
      state.values,
      this.#min,
      this.#max,
    );
  }

  getLockedValues(): readonly string[] {
    return CheckboxGroupModel.#getLockedValues(this.#options, this.getState().values);
  }

  /** The values after the enabled options changed to `nextEnabled`: the others and the order stay. */
  resolveNextValues(nextEnabled: readonly string[]): readonly string[] {
    const { values } = this.getState();
    const remaining = new Set([...this.getLockedValues(), ...nextEnabled]);
    const kept = values.filter((value) => remaining.has(value));
    const added = nextEnabled.filter((value) => !values.includes(value));
    return added.length === 0 && kept.length === values.length ? values : [...kept, ...added];
  }

  commitValues(nextValues: readonly string[]): void {
    if (this.#controlled) {
      return;
    }
    const selectionModel = CheckboxGroupModel.#createSelectionModel(
      this.#options,
      nextValues,
      this.#min,
      this.#max,
    );
    this.updateState((prev) => ({
      ...prev,
      values: nextValues,
      selectAllState: selectionModel.getSelectAllState(),
    }));
  }
}
