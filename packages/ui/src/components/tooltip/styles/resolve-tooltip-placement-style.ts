import type { FloatingPlacement } from "@voloux/core";
import type { PrimitiveStyle } from "@voloux/primitives";

export function resolveTooltipPlacementStyle(
  placement: FloatingPlacement,
  offset: number,
): PrimitiveStyle {
  if (placement.startsWith("bottom")) {
    if (placement === "bottom-start") {
      return { top: "100%", left: 0, paddingTop: offset };
    }
    if (placement === "bottom-end") {
      return { top: "100%", right: 0, paddingTop: offset };
    }
    return { top: "100%", left: "50%", paddingTop: offset, transform: "translateX(-50%)" };
  }
  if (placement.startsWith("left")) {
    if (placement === "left-start") {
      return { right: "100%", top: 0, paddingRight: offset };
    }
    if (placement === "left-end") {
      return { right: "100%", bottom: 0, paddingRight: offset };
    }
    return { right: "100%", top: "50%", paddingRight: offset, transform: "translateY(-50%)" };
  }
  if (placement.startsWith("right")) {
    if (placement === "right-start") {
      return { left: "100%", top: 0, paddingLeft: offset };
    }
    if (placement === "right-end") {
      return { left: "100%", bottom: 0, paddingLeft: offset };
    }
    return { left: "100%", top: "50%", paddingLeft: offset, transform: "translateY(-50%)" };
  }
  if (placement === "top-start") {
    return { bottom: "100%", left: 0, paddingBottom: offset };
  }
  if (placement === "top-end") {
    return { bottom: "100%", right: 0, paddingBottom: offset };
  }
  return { bottom: "100%", left: "50%", paddingBottom: offset, transform: "translateX(-50%)" };
}
