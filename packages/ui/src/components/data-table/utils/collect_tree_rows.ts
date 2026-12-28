/** All rows with their nested rows, whether these are shown or not. */
export function collectTreeRows<T>(
  rows: readonly T[],
  getSubRows: ((row: T) => readonly T[] | undefined) | undefined,
): readonly T[] {
  if (getSubRows === undefined) {
    return rows;
  }
  return rows.flatMap((row) => [row, ...collectTreeRows(getSubRows(row) ?? [], getSubRows)]);
}
