/** The sizes that decide how many pages fit in a row, in pixels. */
export interface PaginationMetrics {
  /** The size of an arrow, of an ellipsis, and of the smallest page button. */
  readonly buttonSize: number;
  readonly gap: number;
  readonly digitWidth: number;
  /** The padding and the borders of a page button, both sides together. */
  readonly inset: number;
}
