import { useMemo } from "react";

import { computeFloatingPosition } from "@voloux/ui/core";
import { useViewport } from "@voloux/ui/primitives";

import type { BoundingRect, FloatingPlacement, FloatingPositionResult } from "@voloux/ui/core";

export function useFloatingPosition(options: {
  readonly open: boolean;
  readonly anchorRect: BoundingRect;
  readonly floatingRect: BoundingRect;
  readonly placement?: FloatingPlacement | undefined;
  readonly offset?: number | undefined;
  readonly padding?: number | undefined;
}): FloatingPositionResult {
  const { open, anchorRect, floatingRect, placement = "bottom", offset, padding } = options;
  const viewport = useViewport();

  return useMemo((): FloatingPositionResult => {
    if (!open) {
      return { x: 0, y: 0, placement, flipped: false, shifted: false, arrowX: null, arrowY: null };
    }

    return computeFloatingPosition({
      anchor: anchorRect,
      floating: { width: floatingRect.width, height: floatingRect.height },
      viewport: {
        width: viewport.width > 0 ? viewport.width : 1024,
        height: viewport.height > 0 ? viewport.height : 768,
      },
      placement,
      offset,
      padding,
    });
  }, [
    open,
    anchorRect,
    floatingRect.width,
    floatingRect.height,
    viewport.width,
    viewport.height,
    placement,
    offset,
    padding,
  ]);
}
