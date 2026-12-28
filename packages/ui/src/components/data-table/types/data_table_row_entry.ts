/** A row in the place where it is shown, among the nested rows of a tree table. */
export interface DataTableRowEntry<T> {
  readonly row: T;
  readonly rowId: string;
  readonly level: number;
  readonly hasSubRows: boolean;
  readonly isExpanded: boolean;
  readonly parentId: string | null;
}
