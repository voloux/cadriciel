import { formatColorWithAlpha, parseColorToOklch } from "@voloux/ui/tokens";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { SchemeTokenSet } from "@voloux/ui/tokens";

export function resolveFocusRingShadow(
  focusRing: ResolvedVolouxConfig["interaction"]["focusRing"],
  schemeTokens: SchemeTokenSet,
): string {
  const { width, offset, style } = focusRing;
  const ringColor = schemeTokens.focusRing;
  const canvasColor = schemeTokens.canvas;

  if (style === "glow") {
    const glowColor = formatColorWithAlpha(parseColorToOklch(ringColor), 0.45);
    const blurRadius = width * 4;
    if (offset > 0) {
      return `0 0 0 ${String(offset)}px ${canvasColor}, 0 0 0 ${String(offset + width)}px ${ringColor}, 0 0 ${String(blurRadius)}px ${glowColor}`;
    }
    return `0 0 0 ${String(width)}px ${ringColor}, 0 0 ${String(blurRadius)}px ${glowColor}`;
  }

  if (style === "double") {
    const innerGap = Math.max(offset, 0);
    const outerGap = offset > 0 ? offset : 1;
    const innerRingEnd = innerGap + width;
    const outerGapEnd = innerRingEnd + outerGap;
    const outerRingEnd = outerGapEnd + width;
    const layers: string[] = [];
    if (innerGap > 0) {
      layers.push(`0 0 0 ${String(innerGap)}px ${canvasColor}`);
    }
    layers.push(`0 0 0 ${String(innerRingEnd)}px ${ringColor}`);
    layers.push(`0 0 0 ${String(outerGapEnd)}px ${canvasColor}`);
    layers.push(`0 0 0 ${String(outerRingEnd)}px ${ringColor}`);
    return layers.join(", ");
  }

  if (offset > 0) {
    return `0 0 0 ${String(offset)}px ${canvasColor}, 0 0 0 ${String(offset + width)}px ${ringColor}`;
  }

  return `0 0 0 ${String(width)}px ${ringColor}`;
}
