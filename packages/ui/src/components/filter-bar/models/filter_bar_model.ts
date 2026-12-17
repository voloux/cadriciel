import { BaseModel } from "@voloux/ui/core";

import type { ActiveFilter } from "../types/active_filter.js";
import type { FilterBarModelOptions } from "../types/filter_bar_model_options.js";
import type { FilterBarState } from "../types/filter_bar_state.js";
import type { FilterFacet } from "../types/filter_facet.js";
import type { FilterOperator } from "../types/filter_operator.js";

export class FilterBarModel extends BaseModel<FilterBarState> {
  #facets: readonly FilterFacet[];
  #filterIdCounter = 0;

  constructor(options: FilterBarModelOptions) {
    super({
      selectedFacetId: options.facets[0]?.id ?? "",
      selectedOperator: "is",
      draftValue: "",
      draftValueTo: "",
      optionPickerOpen: false,
      hoveredControlKey: null,
      focusedControlKey: null,
      searchFocused: false,
    });
    this.#facets = options.facets;
  }

  syncFacets(facets: readonly FilterFacet[]): void {
    this.#facets = facets;
  }

  getSelectedFacet(): FilterFacet | undefined {
    const selectedFacetId = this.getState().selectedFacetId;
    return this.#facets.find((facet) => facet.id === selectedFacetId) ?? this.#facets[0];
  }

  selectFacet(facetId: string): void {
    const currentEffective = this.getSelectedFacet()?.id ?? "";
    this.updateState((prev) => ({
      ...prev,
      selectedFacetId: facetId,
      draftValue: facetId !== currentEffective ? "" : prev.draftValue,
      draftValueTo: facetId !== currentEffective ? "" : prev.draftValueTo,
      optionPickerOpen: false,
    }));
  }

  selectOperator(operator: FilterOperator): void {
    this.updateState((prev) => ({ ...prev, selectedOperator: operator, optionPickerOpen: false }));
  }

  setDraftValue(value: string): void {
    this.updateState((prev) => (prev.draftValue === value ? prev : { ...prev, draftValue: value }));
  }

  setDraftValueTo(value: string): void {
    this.updateState((prev) =>
      prev.draftValueTo === value ? prev : { ...prev, draftValueTo: value },
    );
  }

  setOptionPickerOpen(open: boolean): void {
    this.updateState((prev) =>
      prev.optionPickerOpen === open ? prev : { ...prev, optionPickerOpen: open },
    );
  }

  toggleOptionPicker(): void {
    this.updateState((prev) => ({ ...prev, optionPickerOpen: !prev.optionPickerOpen }));
  }

  selectOptionValue(option: string): void {
    this.updateState((prev) => ({ ...prev, draftValue: option, optionPickerOpen: false }));
  }

  setHoveredControlKey(key: string | null): void {
    this.updateState((prev) =>
      prev.hoveredControlKey === key ? prev : { ...prev, hoveredControlKey: key },
    );
  }

  clearHoveredControlKey(key: string): void {
    this.updateState((prev) =>
      prev.hoveredControlKey === key ? { ...prev, hoveredControlKey: null } : prev,
    );
  }

  setFocusedControlKey(key: string | null): void {
    this.updateState((prev) =>
      prev.focusedControlKey === key ? prev : { ...prev, focusedControlKey: key },
    );
  }

  clearFocusedControlKey(key: string): void {
    this.updateState((prev) =>
      prev.focusedControlKey === key ? { ...prev, focusedControlKey: null } : prev,
    );
  }

  setSearchFocused(focused: boolean): void {
    this.updateState((prev) =>
      prev.searchFocused === focused ? prev : { ...prev, searchFocused: focused },
    );
  }

  buildNextFilter(activeFilters: readonly ActiveFilter[]): ActiveFilter | null {
    const state = this.getState();
    const effectiveFacetId = this.getSelectedFacet()?.id ?? "";
    const trimmed = state.draftValue.trim();
    if (effectiveFacetId.length === 0 || trimmed.length === 0) {
      return null;
    }
    const takenIds = new Set(activeFilters.map((filter) => filter.id));
    let nextId: string;
    do {
      this.#filterIdCounter += 1;
      nextId = `${effectiveFacetId}-${state.selectedOperator}-${trimmed}-${String(this.#filterIdCounter)}`;
    } while (takenIds.has(nextId));

    const nextFilter: ActiveFilter = {
      id: nextId,
      facetId: effectiveFacetId,
      operator: state.selectedOperator,
      value: trimmed,
      valueTo:
        state.selectedOperator === "between" && state.draftValueTo.trim().length > 0
          ? state.draftValueTo.trim()
          : undefined,
    };

    this.updateState((prev) => ({
      ...prev,
      draftValue: "",
      draftValueTo: "",
      optionPickerOpen: false,
    }));

    return nextFilter;
  }
}
