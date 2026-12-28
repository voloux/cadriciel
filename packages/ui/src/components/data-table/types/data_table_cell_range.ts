/** A block of cells, as places among the shown rows and columns. */
export interface DataTableCellRange {
  readonly rowStart: number;
  readonly rowEnd: number;
  readonly columnStart: number;
  readonly columnEnd: number;
}
