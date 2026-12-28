export interface ResizeHandleOptions {
  readonly orientation: "horizontal" | "vertical";
  readonly size: number;
  readonly defaultSize: number;
  readonly minSize: number;
  readonly maxSize: number;
  readonly step?: number | undefined;
  readonly invertDelta?: boolean | undefined;
  /** Direction of the resized layout, if it differs from the configured one. */
  readonly direction?: "ltr" | "rtl" | undefined;
  readonly enabled?: boolean | undefined;
  readonly snapPoints?: readonly number[] | undefined;
  readonly formatHud?: ((size: number) => string) | undefined;
  readonly onSizeChange: (nextSize: number) => void;
  readonly onResizeEnd?: ((finalSize: number) => void) | undefined;
}
