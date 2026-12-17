import { BaseModel } from "@voloux/ui/core";

import { operationsInitialChecklist } from "../constants/operations_initial_checklist.ts";

import type { OperationsActiveFilters } from "../types/operations_active_filters.ts";
import type { OperationsChecklistItem } from "../types/operations_checklist_item.ts";
import type { SiteOperationsSectionState } from "../types/site_operations_section_state.ts";

export class SiteOperationsSectionModel extends BaseModel<SiteOperationsSectionState> {
  constructor() {
    super({
      activeFilters: [],
      activeViewId: "all",
      searchQuery: "",
      selectedCount: 2,
      page: 1,
      checklist: operationsInitialChecklist,
    });
  }

  setActiveFilters(activeFilters: OperationsActiveFilters, activeViewId: string): void {
    this.updateState((prev) => ({ ...prev, activeFilters, activeViewId }));
  }

  setSearchQuery(searchQuery: string): void {
    this.updateState((prev) =>
      prev.searchQuery === searchQuery ? prev : { ...prev, searchQuery },
    );
  }

  setSelectedCount(selectedCount: number): void {
    this.updateState((prev) =>
      prev.selectedCount === selectedCount ? prev : { ...prev, selectedCount },
    );
  }

  setPage(page: number): void {
    this.updateState((prev) => (prev.page === page ? prev : { ...prev, page }));
  }

  setChecklist(checklist: readonly OperationsChecklistItem[]): void {
    this.updateState((prev) => ({ ...prev, checklist }));
  }
}
