import type { PaginationMetrics } from "./pagination_metrics.js";

export interface PaginationModelOptions {
  readonly page: number;
  readonly totalPages: number;
  readonly siblingCount?: number | undefined;
  readonly boundaryCount?: number | undefined;
  /** Without them, the row always shows all the pages asked for. */
  readonly metrics?: PaginationMetrics | undefined;
}
