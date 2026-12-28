import type { DataTableColumn } from "./data_table_column.js";
import type { DataTableColumnLayout } from "./data_table_column_layout.js";
import type { DataTablePartProps } from "./data_table_part_props.js";
import type { DataTableRowEntry } from "./data_table_row_entry.js";

export interface DataTableCellProps<
  T extends Readonly<Record<string, unknown>> = Readonly<Record<string, unknown>>,
> extends DataTablePartProps<T> {
  readonly column: DataTableColumn<T>;
  readonly columnIndex: number;
  readonly columnLayout: DataTableColumnLayout;
  readonly width: number;
  readonly entry: DataTableRowEntry<T>;
  readonly rowIndex: number;
  /** The height that is left for the content of rows that do not grow. */
  readonly maxHeight: number | undefined;
  readonly isRowSelected: boolean;
  readonly isRowHovered: boolean;
  /** Whether the arrow keys start from this cell. */
  readonly isActive: boolean;
  readonly isEditing: boolean;
  readonly isTabStop: boolean;
  readonly isInRange: boolean;
  readonly ariaColIndex: number | undefined;
  readonly onCopy: (text: string) => void;
}
