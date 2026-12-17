export interface PaginationModelOptions {
  readonly page: number;
  readonly totalPages: number;
  readonly siblingCount?: number | undefined;
  readonly boundaryCount?: number | undefined;
}
