import { BaseModel, FuzzyMatcher } from "@voloux/ui/core";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { ComboboxOption } from "../types/combobox_option.js";
import type { ComboboxState } from "../types/combobox_state.js";

export class ComboboxModel extends BaseModel<ComboboxState> {
  /** Every option seen so far: the chosen one keeps its label while others are listed. */
  readonly #knownOptions: Map<string, ComboboxOption>;
  #options: readonly ComboboxOption[];
  #unlistedOptions: readonly ComboboxOption[] | undefined;
  #searchedQuery: string | undefined;
  #controlled: boolean;

  constructor(options: {
    readonly options: readonly ComboboxOption[];
    readonly initialValue?: string | undefined;
    readonly controlled?: boolean | undefined;
    readonly disabled?: boolean | undefined;
    readonly invalid?: boolean | undefined;
    readonly loading?: boolean | undefined;
    readonly creatable?: boolean | undefined;
  }) {
    const knownOptions = new Map(options.options.map((option) => [option.value, option]));
    const selectedLabel = ComboboxModel.#readLabel(knownOptions, options.initialValue);
    const inputs = {
      value: options.initialValue,
      selectedLabel,
      query: selectedLabel,
      activeIndex: 0,
      loading: options.loading === true,
      failed: false,
      creatable: options.creatable === true,
    };

    super({
      ...inputs,
      ...ComboboxModel.#deriveQueryState(options.options, undefined, inputs),
      open: false,
      focused: false,
      disabled: options.disabled === true,
      invalid: options.invalid === true,
    });
    this.#knownOptions = knownOptions;
    this.#options = options.options;
    this.#controlled = options.controlled === true;
  }

  static #readLabel(
    knownOptions: ReadonlyMap<string, ComboboxOption>,
    value: string | undefined,
  ): string {
    return value === undefined ? "" : (knownOptions.get(value)?.label ?? value);
  }

  /** The label of the chosen option is not a search, so everything is listed with it. */
  static #readSearchText({
    query,
    selectedLabel,
  }: Pick<ComboboxState, "query" | "selectedLabel">): string {
    return query === selectedLabel ? "" : query;
  }

  static #deriveQueryState(
    options: readonly ComboboxOption[],
    searchedQuery: string | undefined,
    input: Pick<
      ComboboxState,
      "activeIndex" | "creatable" | "failed" | "loading" | "query" | "selectedLabel"
    >,
  ): Pick<
    ComboboxState,
    | "clampedActiveIndex"
    | "filteredOptions"
    | "showCreateRow"
    | "totalActionableCount"
    | "trimmedQuery"
  > {
    const trimmedQuery = input.query.trim();
    const searchText = ComboboxModel.#readSearchText(input);
    // What the app has found for a text is listed as it is.
    const filterQuery = searchText === searchedQuery ? "" : searchText;
    // A message takes the place of the options then, so none of them can be chosen.
    const filteredOptions =
      input.loading || input.failed
        ? []
        : FuzzyMatcher.fuzzyFilterItems(options, filterQuery, (option) => option.label).map(
            (entry) => entry.item,
          );

    const lower = trimmedQuery.toLowerCase();
    let hasExactMatch = false;
    for (const option of options) {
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
      trimmedQuery,
      filteredOptions,
      showCreateRow,
      totalActionableCount,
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
    readonly unlistedOptions?: readonly ComboboxOption[] | undefined;
    readonly searchedQuery?: string | undefined;
    readonly controlled: boolean;
    readonly value?: string | undefined;
    readonly disabled: boolean;
    readonly invalid: boolean;
    readonly loading: boolean;
    readonly failed?: boolean | undefined;
    readonly creatable: boolean;
  }): void {
    const isFailed = options.failed === true;
    const optionsChanged =
      this.#options !== options.options ||
      this.#unlistedOptions !== options.unlistedOptions ||
      this.#searchedQuery !== options.searchedQuery;
    if (optionsChanged) {
      for (const option of [...(options.unlistedOptions ?? []), ...options.options]) {
        this.#knownOptions.set(option.value, option);
      }
    }
    this.#options = options.options;
    this.#unlistedOptions = options.unlistedOptions;
    this.#searchedQuery = options.searchedQuery;
    this.#controlled = options.controlled;

    this.syncStateSilent((prev) => {
      const nextValue = options.controlled ? options.value : prev.value;
      // A text that is being typed stays until something else is chosen.
      const nextQuery =
        prev.value !== nextValue || prev.query === prev.selectedLabel
          ? ComboboxModel.#readLabel(this.#knownOptions, nextValue)
          : prev.query;

      if (
        !optionsChanged &&
        prev.value === nextValue &&
        prev.query === nextQuery &&
        prev.disabled === options.disabled &&
        prev.invalid === options.invalid &&
        prev.loading === options.loading &&
        prev.failed === isFailed &&
        prev.creatable === options.creatable
      ) {
        return prev;
      }

      return this.#derive({
        ...prev,
        value: nextValue,
        query: nextQuery,
        disabled: options.disabled,
        invalid: options.invalid,
        loading: options.loading,
        failed: isFailed,
        creatable: options.creatable,
      });
    });
  }

  /** The state with everything that follows from its text, its value, and the options. */
  #derive(state: ComboboxState): ComboboxState {
    const selectedLabel = ComboboxModel.#readLabel(this.#knownOptions, state.value);
    return {
      ...state,
      selectedLabel,
      ...ComboboxModel.#deriveQueryState(this.#options, this.#searchedQuery, {
        ...state,
        selectedLabel,
      }),
    };
  }

  selectOption(option: ComboboxOption): boolean {
    const state = this.getState();
    if (state.disabled || option.disabled === true) {
      return false;
    }
    const nextValue = this.#controlled ? state.value : option.value;
    this.updateState((prev) =>
      this.#derive({ ...prev, value: nextValue, query: option.label, open: false }),
    );
    return true;
  }

  createFromQuery(): string | null {
    const state = this.getState();
    if (state.disabled || state.trimmedQuery.length === 0) {
      return null;
    }
    const created = state.trimmedQuery;
    const nextValue = this.#controlled ? state.value : created;
    this.updateState((prev) =>
      this.#derive({ ...prev, value: nextValue, query: created, open: false }),
    );
    return created;
  }

  setQueryAndOpen(nextText: string): void {
    this.updateState((prev) =>
      prev.disabled ? prev : this.#derive({ ...prev, query: nextText, activeIndex: 0, open: true }),
    );
  }

  openDropdown(activeIndex?: number): void {
    this.updateState((prev) =>
      this.#derive({ ...prev, activeIndex: activeIndex ?? prev.activeIndex, open: true }),
    );
  }

  closeDropdown(resetQuery: boolean): void {
    this.updateState((prev) => {
      const nextQuery = resetQuery ? prev.selectedLabel : prev.query;
      if (!prev.open && nextQuery === prev.query) {
        return prev;
      }
      return this.#derive({ ...prev, query: nextQuery, open: false });
    });
  }

  /** The text to find options for. It is empty until something is typed. */
  getSearchText(): string {
    return ComboboxModel.#readSearchText(this.getState());
  }

  /** Shows the chosen option again in place of a text that was only typed. */
  resetQuery(): void {
    this.updateState((prev) =>
      prev.query === prev.selectedLabel
        ? prev
        : this.#derive({ ...prev, query: prev.selectedLabel }),
    );
  }

  setFocused(focused: boolean): void {
    this.updateState((prev) => {
      if (focused && !prev.disabled) {
        return { ...prev, focused: true, open: true };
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
