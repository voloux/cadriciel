export interface RovingFocusOptions {
  readonly count: number;
  readonly orientation?: "horizontal" | "vertical" | "grid" | undefined;
  readonly direction?: "ltr" | "rtl" | undefined;
  readonly columns?: number | undefined;
  readonly wrap?: boolean | undefined;
  readonly loop?: boolean | undefined;
  readonly pageSize?: number | undefined;
  readonly initialIndex?: number | undefined;
  readonly disabledIndices?: readonly number[] | undefined;
}
