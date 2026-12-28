import type { RefObject } from "react";

export interface AnchoredPanelOptions {
  /** The positioned element that the panel is declared in and lined up with. */
  readonly anchorRef: RefObject<unknown>;
  readonly open: boolean;
  /** Lets presses through, for a tooltip or while the panel plays its exit animation. */
  readonly inert?: boolean | undefined;
  /** Shows the panel at the bottom edge of the window, for small touch screens. */
  readonly sheet?: boolean | undefined;
  /** Side to open on as long as there is room. Defaults to `"bottom"`. */
  readonly side?: "top" | "bottom" | undefined;
  /**
   * `"stretch"` (default) makes the panel as wide as its anchor. `"start"`, `"center"`, and `"end"`
   * give it the width of its content, line it up accordingly, and move it as far as it needs to
   * stay in the window.
   */
  readonly align?: "stretch" | "start" | "center" | "end" | undefined;
  /** Writing direction that `align` follows. Defaults to the direction of the provider. */
  readonly direction?: "ltr" | "rtl" | undefined;
  /** Gap between the anchor and the panel in pixels. */
  readonly offset: number;
  /** Tallest the panel gets where the window has more room. Unlimited by default. */
  readonly maxHeight?: number | undefined;
  readonly zIndex: number;
}
