import { BaseModel, FuzzyMatcher } from "@voloux/ui/core";

import type { BoundingRect } from "@voloux/ui/core";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { ComboboxOption } from "../types/combobox_option.js";
import type { ComboboxState } from "../types/combobox_state.js";

export class ComboboxModel extends BaseModel<ComboboxState> {
  static readonly DEFAULT_ANCHOR_RECT: BoundingRect = { x: 0, y: 0, width: 240, height: 40 };

  #options: readonly ComboboxOption[];
  #controlled: boolean;
  #trackedValue: string | undefined;
  #trackedSelectedLabel: string;

  constructor(options: {
    readonly options: readonly ComboboxOption[];
    readonly initialValue?: string | undefined;
    readonly controlled?: boolean | undefined;
    readonly disabled?: boolean | undefined;
    readonly invalid?: boolean | undefined;
    readonly loading?: boolean | undefined;
    readonly creatable?: boolean | undefined;
  }) {
    const selectedLabel = ComboboxModel.#findOptionLabel(options.options, options.initialValue);
    const derived = ComboboxModel.#deriveQueryState({
      options: options.options,
      value: options.initialValue,
      query: selectedLabel,
      activeIndex: 0,
      loading: options.loading === true,
      creatable: options.creatable === true,
    });

    super({
      value: options.initialValue,
      ...derived,
      open: false,
      anchorRect: ComboboxModel.DEFAULT_ANCHOR_RECT,
      focused: false,
      disabled: options.disabled === true,
      invalid: options.invalid === true,
      loading: options.loading === true,
      creatable: options.creatable === true,
    });
    this.#options = options.options;
    this.#controlled = options.controlled === true;
    this.#trackedValue = options.initialValue;
    this.#trackedSelectedLabel = selectedLabel;
  }

  static #findOptionLabel(options: readonly ComboboxOption[], value: string | undefined): string {
    if (value === undefined) {
      return "";
    }
    for (const option of options) {
      if (option.value === value) {
        return option.label;
      }
    }
    return value;
  }

  static #deriveQueryState(input: {
    readonly options: readonly ComboboxOption[];
    readonly value: string | undefined;
    readonly query: string;
    readonly activeIndex: number;
    readonly loading: boolean;
    readonly creatable: boolean;
  }): {
    readonly selectedLabel: string;
    readonly isSelectionResolved: boolean;
    readonly query: string;
    readonly trimmedQuery: string;
    readonly filteredOptions: readonly ComboboxOption[];
    readonly showCreateRow: boolean;
    readonly totalActionableCount: number;
    readonly activeIndex: number;
    readonly clampedActiveIndex: number;
  } {
    const selectedLabel = ComboboxModel.#findOptionLabel(input.options, input.value);
    const isSelectionResolved =
      input.value === undefined || input.options.some((option) => option.value === input.value);
    const trimmedQuery = input.query.trim();
    const filterQuery = input.query === selectedLabel ? "" : input.query;
    const filteredOptions = FuzzyMatcher.fuzzyFilterItems(
      input.options,
      filterQuery,
      (option) => option.label,
    ).map((entry) => entry.item);

    const lower = trimmedQuery.toLowerCase();
    let hasExactMatch = false;
    for (const option of input.options) {
      if (option.label.toLowerCase() === lower || option.value.toLowerCase() === lower) {
        hasExactMatch = true;
        break;
      }
    }
    const showCreateRow =
      input.creatable && trimmedQuery.length > 0 && !hasExactMatch && !input.loading;
    const totalActionableCount = filteredOptions.length + (showCreateRow ? 1 : 0);
    const clampedActiveIndex =
      totalActionableCount > 0 ? Math.min(input.activeIndex, totalActionableCount - 1) : -1;

    return {
      selectedLabel,
      isSelectionResolved,
      query: input.query,
      trimmedQuery,
      filteredOptions,
      showCreateRow,
      totalActionableCount,
      activeIndex: input.activeIndex,
      clampedActiveIndex,
    };
  }

  static resolveOptionBackground(
    isActive: boolean,
    isSelected: boolean,
    activeColor: string,
    selectedColor: string,
  ): string {
    if (isActive) {
      return activeColor;
    }
    if (isSelected) {
      return selectedColor;
    }
    return "transparent";
  }

  syncExternal(options: {
    readonly options: readonly ComboboxOption[];
    readonly controlled: boolean;
    readonly value?: string | undefined;
    readonly disabled: boolean;
    readonly invalid: boolean;
    readonly loading: boolean;
    readonly creatable: boolean;
  }): void {
    const optionsChanged = this.#options !== options.options;
    this.#options = options.options;
    this.#controlled = options.controlled;

    this.syncStateSilent((prev) => {
      const nextValue = options.controlled ? options.value : prev.value;
      const nextSelectedLabel = ComboboxModel.#findOptionLabel(this.#options, nextValue);
      const isSelectionResolved =
        nextValue === undefined || this.#options.some((option) => option.value === nextValue);

      let nextQuery = prev.query;
      if (this.#trackedValue !== nextValue || this.#trackedSelectedLabel !== nextSelectedLabel) {
        const prevTrackedValue = this.#trackedValue;
        const prevTrackedLabel = this.#trackedSelectedLabel;
        this.#trackedValue = nextValue;
        this.#trackedSelectedLabel = nextSelectedLabel;
        if (
          prevTrackedValue !== nextValue ||
          (isSelectionResolved && prev.query === prevTrackedLabel)
        ) {
          nextQuery = nextSelectedLabel;
        }
      }

      if (
        !optionsChanged &&
        prev.value === nextValue &&
        prev.query === nextQuery &&
        prev.disabled === options.disabled &&
        prev.invalid === options.invalid &&
        prev.loading === options.loading &&
        prev.creatable === options.creatable
      ) {
        return prev;
      }

      const derived = ComboboxModel.#deriveQueryState({
        options: this.#options,
        value: nextValue,
        query: nextQuery,
        activeIndex: prev.activeIndex,
        loading: options.loading,
        creatable: options.creatable,
      });

      return {
        ...prev,
        value: nextValue,
        ...derived,
        disabled: options.disabled,
        invalid: options.invalid,
        loading: options.loading,
        creatable: options.creatable,
      };
    });
  }

  selectOption(option: ComboboxOption): boolean {
    const state = this.getState();
    if (state.disabled || option.disabled === true) {
      return false;
    }
    const nextValue = this.#controlled ? state.value : option.value;
    this.#trackedValue = nextValue;
    this.#trackedSelectedLabel = ComboboxModel.#findOptionLabel(this.#options, nextValue);
    this.updateState((prev) => {
      const derived = ComboboxModel.#deriveQueryState({
        options: this.#options,
        value: nextValue,
        query: option.label,
        activeIndex: prev.activeIndex,
        loading: prev.loading,
        creatable: prev.creatable,
      });
      return { ...prev, value: nextValue, ...derived, open: false };
    });
    return true;
  }

  createFromQuery(): string | null {
    const state = this.getState();
    if (state.disabled || state.trimmedQuery.length === 0) {
      return null;
    }
    const created = state.trimmedQuery;
    const nextValue = this.#controlled ? state.value : created;
    this.#trackedValue = nextValue;
    this.#trackedSelectedLabel = ComboboxModel.#findOptionLabel(this.#options, nextValue);
    this.updateState((prev) => {
      const derived = ComboboxModel.#deriveQueryState({
        options: this.#options,
        value: nextValue,
        query: created,
        activeIndex: prev.activeIndex,
        loading: prev.loading,
        creatable: prev.creatable,
      });
      return { ...prev, value: nextValue, ...derived, open: false };
    });
    return created;
  }

  setQueryAndOpen(nextText: string, anchorRect: BoundingRect): void {
    this.updateState((prev) => {
      if (prev.disabled) {
        return prev;
      }
      const derived = ComboboxModel.#deriveQueryState({
        options: this.#options,
        value: prev.value,
        query: nextText,
        activeIndex: 0,
        loading: prev.loading,
        creatable: prev.creatable,
      });
      return { ...prev, ...derived, open: true, anchorRect };
    });
  }

  openDropdown(anchorRect?: BoundingRect, activeIndex?: number): void {
    this.updateState((prev) => {
      const nextActiveIndex = activeIndex ?? prev.activeIndex;
      const derived = ComboboxModel.#deriveQueryState({
        options: this.#options,
        value: prev.value,
        query: prev.query,
        activeIndex: nextActiveIndex,
        loading: prev.loading,
        creatable: prev.creatable,
      });
      return { ...prev, ...derived, open: true, anchorRect: anchorRect ?? prev.anchorRect };
    });
  }

  closeDropdown(resetQuery: boolean): void {
    this.updateState((prev) => {
      const nextQuery = resetQuery && prev.isSelectionResolved ? prev.selectedLabel : prev.query;
      if (!prev.open && nextQuery === prev.query) {
        return prev;
      }
      const derived = ComboboxModel.#deriveQueryState({
        options: this.#options,
        value: prev.value,
        query: nextQuery,
        activeIndex: prev.activeIndex,
        loading: prev.loading,
        creatable: prev.creatable,
      });
      return { ...prev, ...derived, open: false };
    });
  }

  setFocused(focused: boolean, anchorRect?: BoundingRect): void {
    this.updateState((prev) => {
      if (focused && !prev.disabled) {
        return { ...prev, focused: true, open: true, anchorRect: anchorRect ?? prev.anchorRect };
      }
      return !prev.focused ? prev : { ...prev, focused: false };
    });
  }

  setActiveIndex(activeIndex: number): void {
    this.updateState((prev) => {
      const clampedActiveIndex =
        prev.totalActionableCount > 0 ? Math.min(activeIndex, prev.totalActionableCount - 1) : -1;
      if (prev.activeIndex === activeIndex && prev.clampedActiveIndex === clampedActiveIndex) {
        return prev;
      }
      return { ...prev, activeIndex, clampedActiveIndex };
    });
  }

  deriveInputSurfaceState(): SurfaceInteractionState {
    const state = this.getState();
    if (state.disabled) {
      return "disabled";
    }
    if (state.focused) {
      return "focus";
    }
    if (state.invalid) {
      return "invalid";
    }
    return "rest";
  }
}
