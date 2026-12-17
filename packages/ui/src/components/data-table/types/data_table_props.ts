import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { DataTableColumn } from "./data_table_column.js";

export interface DataTableProps<
  T extends Readonly<Record<string, unknown>> = Readonly<Record<string, unknown>>,
> {
  readonly columns: ReadonlyArray<DataTableColumn<T>>;
  readonly rows: readonly T[];
  readonly getRowId: (row: T) => string;
  readonly selectable?: boolean | undefined;
  readonly selectedRowIds?: readonly string[] | undefined;
  readonly defaultSelectedRowIds?: readonly string[] | undefined;
  readonly onSelectionChange?: ((selectedIds: readonly string[]) => void) | undefined;
  readonly virtualizeColumns?: boolean | undefined;
  readonly viewportWidth?: number | undefined;
  readonly gridNavigation?: boolean | undefined;
  readonly onCellCommit?: ((rowId: string, columnId: string, value: string) => void) | undefined;
  readonly onPasteCells?:
    | ((
        edits: ReadonlyArray<{
          readonly rowId: string;
          readonly columnId: string;
          readonly value: string;
        }>,
      ) => void)
    | undefined;
  readonly getSubRows?: ((row: T) => readonly T[] | undefined) | undefined;
  readonly filterable?: boolean | undefined;
  readonly filterPlaceholder?: string | undefined;
  readonly filterValue?: string | undefined;
  readonly onFilterChange?: ((value: string) => void) | undefined;
  readonly paginated?: boolean | undefined;
  readonly pageSize?: number | undefined;
  readonly page?: number | undefined;
  readonly defaultPage?: number | undefined;
  readonly onPageChange?: ((page: number) => void) | undefined;
  readonly renderExpandedRow?: ((row: T) => ReactNode) | undefined;
  readonly onExportCsv?: ((csv: string) => void) | undefined;
  readonly reorderableColumns?: boolean | undefined;
  readonly onColumnOrderChange?: ((columnKeys: readonly string[]) => void) | undefined;
  readonly onColumnWidthsChange?: ((widths: Readonly<Record<string, number>>) => void) | undefined;
  readonly reorderableRows?: boolean | undefined;
  readonly onRowOrderChange?: ((rowIds: readonly string[]) => void) | undefined;
  readonly rowHeight?: number | undefined;
  readonly viewportHeight?: number | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
