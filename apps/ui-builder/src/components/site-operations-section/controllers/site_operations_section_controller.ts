import { BaseController } from "@voloux/ui/core";

import { operationsServiceRows } from "../constants/operations_service_rows.ts";
import { SiteOperationsSectionModel } from "../models/site_operations_section_model.ts";

import type { OperationsActiveFilters } from "../types/operations_active_filters.ts";
import type { OperationsChecklistItem } from "../types/operations_checklist_item.ts";
import type { OperationsServiceRow } from "../types/operations_service_row.ts";
import type { SiteOperationsSectionState } from "../types/site_operations_section_state.ts";

export class SiteOperationsSectionController extends BaseController<
  SiteOperationsSectionState,
  SiteOperationsSectionModel
> {
  constructor(model: SiteOperationsSectionModel = new SiteOperationsSectionModel()) {
    super(model);
  }

  static filterRows(
    activeFilters: OperationsActiveFilters,
    searchQuery: string,
  ): readonly OperationsServiceRow[] {
    const query = searchQuery.trim().toLowerCase();
    return operationsServiceRows.filter((row) => {
      for (const filter of activeFilters) {
        const value = row[filter.facetId];
        if (typeof value === "string") {
          if (filter.operator === "is" && value !== filter.value) {
            return false;
          }
          if (
            filter.operator === "contains" &&
            !value.toLowerCase().includes(filter.value.toLowerCase())
          ) {
            return false;
          }
        }
      }
      if (query.length === 0) {
        return true;
      }
      return (
        row.service.toLowerCase().includes(query) ||
        row.region.toLowerCase().includes(query) ||
        row.owner.toLowerCase().includes(query)
      );
    });
  }

  updateFilters(next: OperationsActiveFilters): void {
    this.model.setActiveFilters(next, "custom");
  }

  selectSavedView(viewId: string, filters: OperationsActiveFilters): void {
    this.model.setActiveFilters(filters, viewId);
  }

  setSearchQuery(query: string): void {
    this.model.setSearchQuery(query);
  }

  setSelectedCount(count: number): void {
    this.model.setSelectedCount(count);
  }

  setPage(page: number): void {
    this.model.setPage(page);
  }

  reorderChecklist(items: readonly OperationsChecklistItem[]): void {
    this.model.setChecklist(items);
  }
}
