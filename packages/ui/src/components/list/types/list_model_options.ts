export interface ListModelOptions {
  readonly itemKeys: readonly string[];
  readonly totalCount: number;
  readonly itemHeight: number;
  readonly viewportHeight: number;
  readonly overscan: number;
  readonly horizontal: boolean;
}
