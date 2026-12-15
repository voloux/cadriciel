import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { ToastPosition } from "../types/toast-position.js";

export function resolveToastPositionStyle(
  tokens: CompiledTokenSet,
  position: ToastPosition,
  zIndex?: number,
): PrimitiveStyle {
  const inset = tokens.spacing["4"] ?? 16;
  const isTop = position.startsWith("top-");
  const isStart = position.endsWith("-start");
  const isEnd = position.endsWith("-end");
  const isCenter = !isStart && !isEnd;

  let alignItems: PrimitiveStyle["alignItems"] = "center";
  if (isStart) {
    alignItems = "flex-start";
  } else if (isEnd) {
    alignItems = "flex-end";
  }

  return {
    position: "fixed",
    top: isTop ? inset : undefined,
    bottom: isTop ? undefined : inset,
    left: isCenter ? "50%" : undefined,
    insetInlineStart: isStart ? inset : undefined,
    insetInlineEnd: isEnd ? inset : undefined,
    transform: isCenter ? "translateX(-50%)" : undefined,
    display: "flex",
    flexDirection: isTop ? "column" : "column-reverse",
    alignItems,
    gap: tokens.spacing["2"] ?? 8,
    zIndex: zIndex ?? 900,
    maxWidth: 420,
    boxSizing: "border-box",
  };
}
