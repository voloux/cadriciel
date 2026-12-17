import { BaseController } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { FilterBarModel } from "../models/filter_bar_model.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { ActiveFilter } from "../types/active_filter.js";
import type { FilterBarModelOptions } from "../types/filter_bar_model_options.js";
import type { FilterBarState } from "../types/filter_bar_state.js";
import type { FilterFacet } from "../types/filter_facet.js";
import type { FilterOperator } from "../types/filter_operator.js";
import type { SavedFilterView } from "../types/saved_filter_view.js";

export class FilterBarController extends BaseController<FilterBarState, FilterBarModel> {
  constructor(modelOrOptions: FilterBarModel | FilterBarModelOptions) {
    const model =
      modelOrOptions instanceof FilterBarModel
        ? modelOrOptions
        : new FilterBarModel(modelOrOptions);
    super(model);
  }

  syncFacets(facets: readonly FilterFacet[]): void {
    this.model.syncFacets(facets);
  }

  getSelectedFacet(): FilterFacet | undefined {
    return this.model.getSelectedFacet();
  }

  selectFacet(facetId: string): void {
    this.model.selectFacet(facetId);
  }

  selectOperator(operator: FilterOperator): void {
    this.model.selectOperator(operator);
  }

  setDraftValue(value: string): void {
    this.model.setDraftValue(value);
  }

  setDraftValueTo(value: string): void {
    this.model.setDraftValueTo(value);
  }

  toggleOptionPicker(): void {
    this.model.toggleOptionPicker();
  }

  handleOptionPickerEscape(
    event: {
      readonly key: string;
      readonly preventDefault: () => void;
      readonly stopPropagation: () => void;
    },
    triggerNode: unknown,
  ): void {
    if (event.key === "Escape" && this.getState().optionPickerOpen) {
      event.preventDefault();
      event.stopPropagation();
      this.model.setOptionPickerOpen(false);
      DomInteractionController.focusDomElement(triggerNode);
    }
  }

  selectOptionValue(option: string, triggerNode: unknown): void {
    this.model.selectOptionValue(option);
    DomInteractionController.focusDomElement(triggerNode);
  }

  handleFocusControl(key: string, shouldShowFocusRing: boolean): void {
    if (shouldShowFocusRing) {
      this.model.setFocusedControlKey(key);
    }
  }

  handleBlurControl(key: string): void {
    this.model.clearFocusedControlKey(key);
  }

  handleHoverInControl(key: string): void {
    this.model.setHoveredControlKey(key);
  }

  handleHoverOutControl(key: string): void {
    this.model.clearHoveredControlKey(key);
  }

  setSearchFocused(focused: boolean): void {
    this.model.setSearchFocused(focused);
  }

  addFilter(
    activeFilters: readonly ActiveFilter[],
    onChange: (nextFilters: readonly ActiveFilter[]) => void,
    onTactile?: (event: HapticEvent) => void,
  ): ActiveFilter | null {
    const nextFilter = this.model.buildNextFilter(activeFilters);
    if (nextFilter === null) {
      return null;
    }
    onTactile?.("selection");
    onChange([...activeFilters, nextFilter]);
    return nextFilter;
  }

  removeFilter(
    filterId: string,
    activeFilters: readonly ActiveFilter[],
    onChange: (nextFilters: readonly ActiveFilter[]) => void,
    onTactile?: (event: HapticEvent) => void,
  ): void {
    onTactile?.("selection");
    onChange(activeFilters.filter((filter) => filter.id !== filterId));
  }

  resetFilters(
    onChange: (nextFilters: readonly ActiveFilter[]) => void,
    onSearchChange?: (query: string) => void,
    onTactile?: (event: HapticEvent) => void,
  ): void {
    onTactile?.("selection");
    onChange([]);
    onSearchChange?.("");
  }

  selectView(
    view: SavedFilterView,
    onChange: (nextFilters: readonly ActiveFilter[]) => void,
    onSelectView?: (selected: SavedFilterView) => void,
    onTactile?: (event: HapticEvent) => void,
  ): void {
    onTactile?.("selection");
    onChange(view.filters);
    onSelectView?.(view);
  }
}
