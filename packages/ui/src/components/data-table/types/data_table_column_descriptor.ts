export interface DataTableColumnDescriptor {
  readonly id: string;
  readonly header: string;
  readonly sortable?: boolean | undefined;
  readonly pinned?: "left" | "right" | undefined;
  readonly align?: "start" | "center" | "end" | undefined;
  readonly widthPx?: number | undefined;
  readonly minWidthPx?: number | undefined;
}
