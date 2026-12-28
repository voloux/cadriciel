import type { BoundingRect, FloatingPlacement } from "@voloux/ui/core";

export interface FloatingPositionHookOptions {
  readonly open: boolean;
  /** `null` as long as the anchor is not measured. */
  readonly anchorRect: BoundingRect | null;
  readonly floatingRect: BoundingRect;
  readonly placement?: FloatingPlacement | undefined;
  readonly direction?: "ltr" | "rtl" | undefined;
  readonly anchorName?: string | undefined;
  readonly offset?: number | undefined;
  readonly padding?: number | undefined;
  /**
   * Lets the popup cover its anchor, as a context menu covers the place that was pressed, so that
   * it can use the whole height of the window.
   */
  readonly coversAnchor?: boolean | undefined;
}
