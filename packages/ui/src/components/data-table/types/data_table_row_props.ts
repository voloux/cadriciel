import type { DataTableCellRange } from "./data_table_cell_range.js";
import type { DataTableColumnLayout } from "./data_table_column_layout.js";
import type { DataTableColumnSlot } from "./data_table_column_slot.js";
import type { DataTablePartProps } from "./data_table_part_props.js";
import type { DataTableRowEntry } from "./data_table_row_entry.js";
import type { DataTableViewState } from "./data_table_view_state.js";

export interface DataTableRowProps<
  T extends Readonly<Record<string, unknown>> = Readonly<Record<string, unknown>>,
> extends DataTablePartProps<T> {
  readonly state: DataTableViewState<T>;
  readonly columnLayout: DataTableColumnLayout;
  readonly columnSlots: ReadonlyArray<DataTableColumnSlot<T>>;
  readonly entry: DataTableRowEntry<T>;
  /** The place among the shown rows. */
  readonly index: number;
  readonly rowHeight: number;
  readonly hasDivider: boolean;
  readonly isSelected: boolean;
  /** Whether Tab enters the rows of the table here. */
  readonly isTabStop: boolean;
  readonly tabStopColumnId: string | undefined;
  /** The marked cells of a table with `gridNavigation`. */
  readonly cellRange: DataTableCellRange | null;
  readonly ariaRowIndex: number | undefined;
  readonly onCopy: (text: string) => void;
}
