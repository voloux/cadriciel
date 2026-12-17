export interface DataTablePendingFocus {
  readonly kind: "row" | "column";
  readonly id: string;
}
