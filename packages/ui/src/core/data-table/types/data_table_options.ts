import type { DataTableColumn } from "./data_table_column.js";

export interface DataTableOptions<T extends Readonly<Record<string, unknown>>> {
  readonly rows: readonly T[];
  readonly columns: readonly DataTableColumn[];
  readonly getRowId: (row: T) => string;
}
