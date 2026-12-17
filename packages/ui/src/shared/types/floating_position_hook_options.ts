import type { BoundingRect, FloatingPlacement } from "@voloux/ui/core";

export interface FloatingPositionHookOptions {
  readonly open: boolean;
  readonly anchorRect: BoundingRect;
  readonly floatingRect: BoundingRect;
  readonly placement?: FloatingPlacement | undefined;
  readonly direction?: "ltr" | "rtl" | undefined;
  readonly anchorName?: string | undefined;
  readonly offset?: number | undefined;
  readonly padding?: number | undefined;
}
