import type { ActiveFilter } from "./active-filter.js";

export interface SavedFilterView {
  readonly id: string;
  readonly label: string;
  readonly filters: readonly ActiveFilter[];
}
