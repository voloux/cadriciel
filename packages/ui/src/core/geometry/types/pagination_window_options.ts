export interface PaginationWindowOptions {
  readonly currentPage: number;
  readonly totalPages: number;
  readonly siblingCount?: number | undefined;
  readonly boundaryCount?: number | undefined;
}
