/** The options that decide which rows and columns are shown, with their defaults applied. */
export interface DataTableLayoutOptions {
  readonly isPaginated: boolean;
  readonly pageSize: number;
  readonly controlledPage: number | undefined;
  readonly rowHeight: number;
  readonly viewportHeight: number;
  readonly viewportWidth: number;
  readonly virtualizeColumns: boolean;
  readonly reorderableRows: boolean;
  readonly selectable: boolean;
  readonly hasExpandedRow: boolean;
}
