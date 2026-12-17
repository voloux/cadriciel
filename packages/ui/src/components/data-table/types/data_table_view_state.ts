import type { DataTableSortDescriptor, VirtualWindow } from "@voloux/ui/core";

import type { DataTablePinLayout } from "./data_table_pin_layout.js";

export interface DataTableViewState<
  T extends Readonly<Record<string, unknown>> = Readonly<Record<string, unknown>>,
> {
  readonly orderedColumnIds: readonly string[];
  readonly visibleRows: readonly T[];
  readonly displayedRows: readonly T[];
  readonly activeFilterText: string;
  readonly sortDescriptors: readonly DataTableSortDescriptor[];
  readonly selectedRowIds: readonly string[];
  readonly expandedIds: readonly string[];
  readonly columnWidths: Readonly<Record<string, number>>;
  readonly currentPage: number;
  readonly totalPages: number;
  readonly pageStartIndex: number;
  readonly pageSize: number;
  readonly isPaginated: boolean;
  readonly virtualWindow: VirtualWindow;
  readonly pinLayout: DataTablePinLayout;
  readonly totalTableWidth: number;
  readonly flexibleColumnId: string | undefined;
  readonly allVisibleSelected: boolean;
  readonly someVisibleSelected: boolean;
  readonly selectAllChecked: boolean | "mixed";
  readonly hoveredRowId: string | null;
  readonly hoveredControlKey: string | null;
  readonly focusedControlKey: string | null;
  readonly filterFocused: boolean;
  readonly resizingColumnId: string | null;
  readonly draggingColumnId: string | null;
  readonly columnDropTargetId: string | null;
  readonly draggingRowId: string | null;
  readonly rowDropTargetId: string | null;
  readonly rowDropsAfterTarget: boolean;
  readonly columnDropsAfterTarget: boolean;
  readonly showLeftShadow: boolean;
  readonly showRightShadow: boolean;
  readonly announcement: string;
}
