import type { DataTableSortDescriptor } from "./data_table_sort_descriptor.js";

export interface DataTableState<T extends Readonly<Record<string, unknown>>> {
  readonly rows: readonly T[];
  readonly sortDescriptors: readonly DataTableSortDescriptor[];
  readonly filterQuery: string;
  readonly selectedRowIds: readonly string[];
  readonly columnWidths: Readonly<Record<string, number>>;
}
