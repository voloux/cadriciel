import type { DataTableRowEntry } from "../types/data_table_row_entry.js";

export function flattenTreeGridRows<T>(options: {
  readonly rows: readonly T[];
  readonly getRowId: (row: T) => string;
  readonly getSubRows?: ((row: T) => readonly T[] | undefined) | undefined;
  readonly expandedIds: ReadonlySet<string>;
}): ReadonlyArray<DataTableRowEntry<T>> {
  const { rows, getRowId, getSubRows, expandedIds } = options;
  const result: Array<DataTableRowEntry<T>> = [];

  const visit = (items: readonly T[], level: number, parentId: string | null): void => {
    for (const row of items) {
      const rowId = getRowId(row);
      const children = getSubRows?.(row);
      const hasSubRows = children !== undefined && children.length > 0;
      const isExpanded = hasSubRows && expandedIds.has(rowId);
      result.push({ row, rowId, level, hasSubRows, isExpanded, parentId });
      if (children !== undefined && isExpanded) {
        visit(children, level + 1, rowId);
      }
    }
  };

  visit(rows, 1, null);
  return result;
}
