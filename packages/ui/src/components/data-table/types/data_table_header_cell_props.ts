import type { DataTableColumn } from "./data_table_column.js";
import type { DataTablePartProps } from "./data_table_part_props.js";
import type { DataTableViewState } from "./data_table_view_state.js";

export interface DataTableHeaderCellProps<
  T extends Readonly<Record<string, unknown>> = Readonly<Record<string, unknown>>,
> extends DataTablePartProps<T> {
  readonly state: DataTableViewState<T>;
  readonly column: DataTableColumn<T>;
  /** The place among all columns of the app. */
  readonly index: number;
  readonly ariaColIndex: number | undefined;
  readonly width: number;
  /** The width of columns for which the app sets none. */
  readonly defaultWidth: number;
}
