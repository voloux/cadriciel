import type { DataTableColumnDescriptor } from "./data_table_column_descriptor.js";

export interface DataTableModelOptions<
  T extends Readonly<Record<string, unknown>> = Readonly<Record<string, unknown>>,
> {
  readonly columns: readonly DataTableColumnDescriptor[];
  readonly rows: readonly T[];
  readonly getRowId: (row: T) => string;
  readonly filterValue?: string | undefined;
  readonly paginated?: boolean | undefined;
  readonly pageSize?: number | undefined;
  readonly page?: number | undefined;
  readonly defaultPage?: number | undefined;
  readonly rowHeight?: number | undefined;
  readonly viewportHeight?: number | undefined;
  readonly reorderableRows?: boolean | undefined;
  readonly selectable?: boolean | undefined;
  readonly selectedRowIds?: readonly string[] | undefined;
  readonly defaultSelectedRowIds?: readonly string[] | undefined;
  readonly hasExpandedRow?: boolean | undefined;
}
