export interface DataTableController<T extends Readonly<Record<string, unknown>>> {
  readonly getRows: () => readonly T[];
  readonly getSortDescriptors: () => ReadonlyArray<{
    readonly columnId: string;
    readonly direction: "asc" | "desc";
  }>;
  readonly toggleSort: (columnId: string, multi?: boolean) => void;
  readonly setFilterQuery: (query: string) => void;
  readonly getColumnWidth: (columnId: string) => number;
  readonly setColumnWidth: (columnId: string, widthPx: number) => void;
  readonly toggleRowSelection: (rowId: string) => readonly string[];
  readonly getSelectedRowIds: () => readonly string[];
  readonly exportCsv: () => string;
}
