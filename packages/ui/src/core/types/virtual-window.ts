export interface VirtualWindow {
  readonly startIndex: number;
  readonly endIndex: number;
  readonly totalHeight: number;
  readonly offsetTop: number;
  readonly items: ReadonlyArray<{
    readonly index: number;
    readonly offsetTop: number;
    readonly size: number;
  }>;
}
