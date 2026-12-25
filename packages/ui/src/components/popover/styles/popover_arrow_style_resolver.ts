import { BaseStyleResolver } from "@voloux/ui/core";

import type { PopoverArrowInput } from "../types/popover_arrow_input.js";
import type { PopoverArrowResult } from "../types/popover_arrow_result.js";

export class PopoverArrowStyleResolver extends BaseStyleResolver<
  PopoverArrowInput,
  PopoverArrowResult
> {
  static resolve(input: PopoverArrowInput): PopoverArrowResult {
    const { placement, borderWidth, size = 8 } = input;
    // Half of the arrow lies outside of the panel, however thick the border of the panel is.
    const outset = -size / 2 - Math.max(0, borderWidth - 1);
    const left = PopoverArrowStyleResolver.#resolveStart(input, input.arrowX, input.floatingWidth);
    const top = PopoverArrowStyleResolver.#resolveStart(input, input.arrowY, input.floatingHeight);

    if (placement.startsWith("top")) {
      return {
        left,
        bottom: outset,
        borderStyle: { borderBottomWidth: borderWidth, borderRightWidth: borderWidth },
        clipPath: PopoverArrowStyleResolver.#resolveClipPath(input, 1, 1),
      };
    }
    if (placement.startsWith("bottom")) {
      return {
        left,
        top: outset,
        borderStyle: { borderTopWidth: borderWidth, borderLeftWidth: borderWidth },
        clipPath: PopoverArrowStyleResolver.#resolveClipPath(input, 0, 0),
      };
    }
    if (placement.startsWith("left")) {
      return {
        right: outset,
        top,
        borderStyle: { borderTopWidth: borderWidth, borderRightWidth: borderWidth },
        clipPath: PopoverArrowStyleResolver.#resolveClipPath(input, 1, 0),
      };
    }
    return {
      left: outset,
      top,
      borderStyle: { borderBottomWidth: borderWidth, borderLeftWidth: borderWidth },
      clipPath: PopoverArrowStyleResolver.#resolveClipPath(input, 0, 1),
    };
  }

  /**
   * The half of the square around its corner at (`tipX`, `tipY`), which becomes the tip, and as
   * much of the other half as it takes to cover the border of the panel.
   */
  static #resolveClipPath(
    { borderWidth, size = 8 }: PopoverArrowInput,
    tipX: 0 | 1,
    tipY: 0 | 1,
  ): string {
    const rest = Math.min(size, Math.round(borderWidth * Math.SQRT2 * 10) / 10);
    const corners = [
      [0, 0],
      [size, 0],
      [size, rest],
      [rest, size],
      [0, size],
    ] as const;
    const points = corners.map(
      ([x, y]) => `${String(tipX === 0 ? x : size - x)}px ${String(tipY === 0 ? y : size - y)}px`,
    );
    return `polygon(${points.join(", ")})`;
  }

  /** Start of the arrow along its edge of the panel, clear of the rounded corners. */
  static #resolveStart(
    { panelRadius, size = 8 }: PopoverArrowInput,
    center: number | null,
    edgeLength: number,
  ): number | undefined {
    if (center === null) {
      return undefined;
    }
    const min = panelRadius + 6;
    const max = Math.max(min, edgeLength - panelRadius - 6);
    return Math.max(min, Math.min(max, center)) - size / 2;
  }

  resolve(input: PopoverArrowInput): PopoverArrowResult {
    return PopoverArrowStyleResolver.resolve(input);
  }
}
