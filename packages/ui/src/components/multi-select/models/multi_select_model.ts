import { BaseModel, SelectionModel } from "@voloux/ui/core";

import type { BoundingRect } from "@voloux/ui/core";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { MultiSelectOption } from "../types/multi_select_option.js";
import type { MultiSelectState } from "../types/multi_select_state.js";

export class MultiSelectModel extends BaseModel<MultiSelectState> {
  static readonly DEFAULT_ANCHOR_RECT: BoundingRect = { x: 0, y: 0, width: 240, height: 40 };

  #options: readonly MultiSelectOption[];
  #controlled: boolean;
  #maxVisibleChips: number;
  #min: number | undefined;
  #max: number | undefined;

  constructor(options: {
    readonly options: readonly MultiSelectOption[];
    readonly initialValues?: readonly string[] | undefined;
    readonly controlled?: boolean | undefined;
    readonly searchable?: boolean | undefined;
    readonly maxVisibleChips?: number | undefined;
    readonly min?: number | undefined;
    readonly max?: number | undefined;
    readonly disabled?: boolean | undefined;
    readonly invalid?: boolean | undefined;
  }) {
    const initialValues = options.initialValues ?? [];
    const maxVisibleChips = Math.max(1, options.maxVisibleChips ?? 3);
    const searchable = options.searchable ?? true;
    const derived = MultiSelectModel.#deriveViews(
      options.options,
      initialValues,
      maxVisibleChips,
      searchable,
      "",
    );

    super({
      values: initialValues,
      ...derived,
      open: false,
      anchorRect: MultiSelectModel.DEFAULT_ANCHOR_RECT,
      searchQuery: "",
      activeIndex: 0,
      triggerFocused: false,
      disabled: options.disabled === true,
      invalid: options.invalid === true,
      searchable,
    });
    this.#options = options.options;
    this.#controlled = options.controlled === true;
    this.#maxVisibleChips = maxVisibleChips;
    this.#min = options.min;
    this.#max = options.max;
  }

  static #deriveViews(
    options: readonly MultiSelectOption[],
    values: readonly string[],
    maxVisibleChips: number,
    searchable: boolean,
    searchQuery: string,
  ): {
    readonly visibleChips: readonly MultiSelectOption[];
    readonly overflowCount: number;
    readonly filteredOptions: readonly MultiSelectOption[];
  } {
    const selectedOptions: MultiSelectOption[] = [];
    for (const val of values) {
      const found = options.find((opt) => opt.value === val);
      if (found !== undefined) {
        selectedOptions.push(found);
      }
    }
    const visibleChips = selectedOptions.slice(0, maxVisibleChips);
    const overflowCount = Math.max(0, selectedOptions.length - visibleChips.length);
    const q = searchQuery.trim().toLowerCase();
    const filteredOptions =
      !searchable || q.length === 0
        ? options
        : options.filter(
            (opt) =>
              opt.label.toLowerCase().includes(q) ||
              (opt.description?.toLowerCase().includes(q) ?? false),
          );
    return { visibleChips, overflowCount, filteredOptions };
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

  static findNextEnabledIndex(
    options: readonly MultiSelectOption[],
    startIndex: number,
    direction: 1 | -1,
  ): number {
    const count = options.length;
    if (count === 0) {
      return -1;
    }
    for (let step = 1; step <= count; step += 1) {
      const candidate = (startIndex + direction * step + count * 2) % count;
      if (options[candidate]?.disabled !== true) {
        return candidate;
      }
    }
    return -1;
  }

  static findBoundaryIndex(options: readonly MultiSelectOption[], fromEnd: boolean): number {
    if (fromEnd) {
      for (let idx = options.length - 1; idx >= 0; idx -= 1) {
        if (options[idx]?.disabled !== true) {
          return idx;
        }
      }
      return -1;
    }
    for (let idx = 0; idx < options.length; idx += 1) {
      if (options[idx]?.disabled !== true) {
        return idx;
      }
    }
    return -1;
  }

  syncExternal(options: {
    readonly options: readonly MultiSelectOption[];
    readonly controlled: boolean;
    readonly value?: readonly string[] | undefined;
    readonly searchable: boolean;
    readonly maxVisibleChips: number;
    readonly min?: number | undefined;
    readonly max?: number | undefined;
    readonly disabled: boolean;
    readonly invalid: boolean;
  }): void {
    const optionsChanged = this.#options !== options.options;
    const maxChipsChanged = this.#maxVisibleChips !== options.maxVisibleChips;
    this.#options = options.options;
    this.#controlled = options.controlled;
    this.#maxVisibleChips = options.maxVisibleChips;
    this.#min = options.min;
    this.#max = options.max;

    this.syncStateSilent((prev) => {
      const nextValues =
        options.controlled && options.value !== undefined ? options.value : prev.values;
      const valuesChanged = !MultiSelectModel.#sameStringArray(prev.values, nextValues);
      if (
        !optionsChanged &&
        !maxChipsChanged &&
        !valuesChanged &&
        prev.searchable === options.searchable &&
        prev.disabled === options.disabled &&
        prev.invalid === options.invalid
      ) {
        return prev;
      }
      const derived = MultiSelectModel.#deriveViews(
        this.#options,
        nextValues,
        this.#maxVisibleChips,
        options.searchable,
        prev.searchQuery,
      );
      return {
        ...prev,
        values: nextValues,
        ...derived,
        searchable: options.searchable,
        disabled: options.disabled,
        invalid: options.invalid,
      };
    });
  }

  getLockedValues(): readonly string[] {
    const disabledValues = new Set<string>();
    for (const option of this.#options) {
      if (option.disabled === true) {
        disabledValues.add(option.value);
      }
    }
    return this.getState().values.filter((value) => disabledValues.has(value));
  }

  createSelectionModel(): SelectionModel {
    const enabledItems: string[] = [];
    for (const opt of this.#options) {
      if (opt.disabled !== true) {
        enabledItems.push(opt.value);
      }
    }
    const lockedCount = this.getLockedValues().length;
    const machineMin = this.#min === undefined ? undefined : Math.max(0, this.#min - lockedCount);
    const machineMax = this.#max === undefined ? undefined : Math.max(0, this.#max - lockedCount);
    return new SelectionModel({
      items: enabledItems,
      mode: "multiple",
      initialSelected: this.getState().values,
      minSelected: machineMin,
      maxSelected: machineMax,
    });
  }

  commitValues(nextValues: readonly string[]): void {
    if (this.#controlled) {
      return;
    }
    this.updateState((prev) => {
      const derived = MultiSelectModel.#deriveViews(
        this.#options,
        nextValues,
        this.#maxVisibleChips,
        prev.searchable,
        prev.searchQuery,
      );
      return { ...prev, values: nextValues, ...derived };
    });
  }

  openDropdown(anchorRect: BoundingRect, activeIndex?: number): void {
    this.updateState((prev) => ({
      ...prev,
      open: true,
      anchorRect,
      activeIndex: activeIndex ?? prev.activeIndex,
    }));
  }

  closeDropdown(): void {
    this.updateState((prev) => {
      if (!prev.open && prev.searchQuery === "") {
        return prev;
      }
      const derived = MultiSelectModel.#deriveViews(
        this.#options,
        prev.values,
        this.#maxVisibleChips,
        prev.searchable,
        "",
      );
      return { ...prev, ...derived, open: false, searchQuery: "" };
    });
  }

  setSearchQuery(searchQuery: string): void {
    this.updateState((prev) => {
      const derived = MultiSelectModel.#deriveViews(
        this.#options,
        prev.values,
        this.#maxVisibleChips,
        prev.searchable,
        searchQuery,
      );
      return { ...prev, ...derived, searchQuery, activeIndex: 0 };
    });
  }

  setActiveIndex(activeIndex: number): void {
    this.updateState((prev) =>
      prev.activeIndex === activeIndex ? prev : { ...prev, activeIndex },
    );
  }

  setTriggerFocused(triggerFocused: boolean): void {
    this.updateState((prev) =>
      prev.triggerFocused === triggerFocused ? prev : { ...prev, triggerFocused },
    );
  }

  deriveTriggerSurfaceState(): SurfaceInteractionState {
    const state = this.getState();
    if (state.disabled) {
      return "disabled";
    }
    if (state.open || state.triggerFocused) {
      return "focus";
    }
    if (state.invalid) {
      return "invalid";
    }
    return "rest";
  }
}
