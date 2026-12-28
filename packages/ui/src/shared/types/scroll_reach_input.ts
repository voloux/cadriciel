import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface ScrollReachInput {
  /** The style of the panel, with its `padding` and the `gap` between its parts. */
  readonly panelStyle: PrimitiveStyle;
  readonly hasHeader: boolean;
  readonly hasFooter: boolean;
  /** How far focus rings and shadows stand out from the content, in pixels. */
  readonly reach: number;
  readonly direction?: "ltr" | "rtl" | undefined;
}
