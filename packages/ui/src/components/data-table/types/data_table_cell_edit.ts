import type { DataTableCellPosition } from "./data_table_cell_position.js";

/** A new value for a cell. */
export interface DataTableCellEdit extends DataTableCellPosition {
  readonly value: string;
}
