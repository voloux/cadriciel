import type { PaginationMetrics } from "./pagination_metrics.js";

export interface PaginationFitOptions {
  readonly totalPages: number;
  readonly siblingCount?: number | undefined;
  readonly boundaryCount?: number | undefined;
  readonly metrics: PaginationMetrics;
}
