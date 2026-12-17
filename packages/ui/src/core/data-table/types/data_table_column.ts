export interface DataTableColumn {
  readonly id: string;
  readonly header: string;
  readonly widthPx?: number | undefined;
  readonly minWidthPx?: number | undefined;
}
