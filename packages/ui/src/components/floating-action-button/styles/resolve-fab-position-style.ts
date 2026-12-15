import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { FloatingActionButtonPosition } from "../types/floating-action-button-position.js";

export function resolveFabPositionStyle(
  position: FloatingActionButtonPosition,
  offset: number,
  zIndex: number,
): PrimitiveStyle {
  if (position === "bottom-start") {
    return { position: "fixed", bottom: offset, insetInlineStart: offset, zIndex };
  }
  if (position === "bottom-center") {
    return {
      position: "fixed",
      bottom: offset,
      left: "50%",
      transform: "translateX(-50%)",
      zIndex,
    };
  }
  if (position === "top-end") {
    return { position: "fixed", top: offset, insetInlineEnd: offset, zIndex };
  }
  if (position === "top-start") {
    return { position: "fixed", top: offset, insetInlineStart: offset, zIndex };
  }
  return { position: "fixed", bottom: offset, insetInlineEnd: offset, zIndex };
}
