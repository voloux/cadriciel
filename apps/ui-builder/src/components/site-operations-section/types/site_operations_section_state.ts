import type { OperationsActiveFilters } from "./operations_active_filters.ts";
import type { OperationsChecklistItem } from "./operations_checklist_item.ts";

export interface SiteOperationsSectionState {
  readonly activeFilters: OperationsActiveFilters;
  readonly activeViewId: string;
  readonly searchQuery: string;
  readonly selectedCount: number;
  readonly page: number;
  readonly checklist: readonly OperationsChecklistItem[];
}
