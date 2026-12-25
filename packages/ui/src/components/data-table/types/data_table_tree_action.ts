/** Opens or closes the nested rows of a row, or moves the focus into or out of them. */
export interface DataTableTreeAction {
  readonly kind: "toggle" | "enter" | "leave";
  readonly rowId: string;
}
