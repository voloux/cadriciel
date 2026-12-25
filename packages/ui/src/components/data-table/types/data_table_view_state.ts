import type { DataTableSortDescriptor, VirtualWindow } from "@voloux/ui/core";

import type { DataTableColumnWindow } from "./data_table_column_window.js";
import type { DataTableInteractionState } from "./data_table_interaction_state.js";
import type { DataTablePinLayout } from "./data_table_pin_layout.js";
import type { DataTableRowEntry } from "./data_table_row_entry.js";

export interface DataTableViewState<
  T extends Readonly<Record<string, unknown>> = Readonly<Record<string, unknown>>,
> extends DataTableInteractionState {
  readonly orderedColumnIds: readonly string[];
  readonly visibleRows: readonly T[];
  readonly displayedRows: readonly T[];
  /** The displayed rows and the nested rows of those that are open. */
  readonly rowEntries: ReadonlyArray<DataTableRowEntry<T>>;
  readonly activeFilterText: string;
  readonly sortDescriptors: readonly DataTableSortDescriptor[];
  readonly selectedRowIds: readonly string[];
  readonly expandedIds: readonly string[];
  readonly treeExpandedIds: readonly string[];
  /** The widths of resized columns. */
  readonly columnWidths: Readonly<Record<string, number>>;
  /** The widths of all columns, in the order of `orderedColumnIds`. */
  readonly orderedColumnWidths: readonly number[];
  readonly currentPage: number;
  readonly totalPages: number;
  readonly pageStartIndex: number;
  readonly pageSize: number;
  readonly isPaginated: boolean;
  /** Whether only the rows in view are rendered, all with the same height. */
  readonly isWindowed: boolean;
  readonly virtualWindow: VirtualWindow;
  /** `null` as long as all columns are rendered. */
  readonly columnWindow: DataTableColumnWindow | null;
  readonly pinLayout: DataTablePinLayout;
  readonly totalTableWidth: number;
  readonly flexibleColumnId: string | undefined;
  readonly allVisibleSelected: boolean;
  readonly someVisibleSelected: boolean;
  readonly selectAllChecked: boolean | "mixed";
  readonly rowDropsAfterTarget: boolean;
  readonly columnDropsAfterTarget: boolean;
}
