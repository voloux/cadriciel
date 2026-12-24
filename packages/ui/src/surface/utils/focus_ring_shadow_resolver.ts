import { ColorSpaceController } from "@voloux/ui/tokens";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { SchemeTokenSet } from "@voloux/ui/tokens";

/**
 * Draws `interaction.focusRing` as a CSS `box-shadow`, so a ring follows the corner radius of the
 * element and can be layered over its elevation shadow. Every web focus ring goes through here.
 */
export class FocusRingShadowResolver {
  static readonly #GLOW_ALPHA = 0.45;
  static readonly #DOUBLE_SEPARATOR_PX = 2;

  /**
   * Color shown between the element and its ring. Surfaces publish their own fill through the
   * custom property, so a ring inside a card, menu, or dialog is separated by that surface's color
   * instead of a stripe of the page canvas.
   */
  static readonly GAP_VAR = "--vx-focus-ring-gap";

  /** Ring around an element, honoring `width`, `offset` (negative values move inside), and `style`. */
  static resolve(
    focusRing: ResolvedVolouxConfig["interaction"]["focusRing"],
    schemeTokens: SchemeTokenSet,
  ): string {
    const { width, offset, style } = focusRing;
    const ring = schemeTokens.focusRing;
    const gap = `var(${FocusRingShadowResolver.GAP_VAR}, ${schemeTokens.canvas})`;
    const layers: string[] = [];

    if (offset < 0) {
      layers.push(`inset 0 0 0 ${String(Math.min(width, -offset))}px ${ring}`);
    } else if (offset > 0) {
      layers.push(`0 0 0 ${String(offset)}px ${gap}`);
    }
    const ringEnd = Math.max(0, offset + width);
    if (ringEnd > 0) {
      layers.push(`0 0 0 ${String(ringEnd)}px ${ring}`);
    }

    if (style === "double") {
      // A second line in the text color keeps the indicator visible where the brand color is not.
      const separatorEnd = ringEnd + FocusRingShadowResolver.#DOUBLE_SEPARATOR_PX;
      layers.push(
        `0 0 0 ${String(separatorEnd)}px ${gap}`,
        `0 0 0 ${String(separatorEnd + Math.max(1, width - 1))}px ${schemeTokens.foreground}`,
      );
    } else if (style === "glow") {
      const glow = ColorSpaceController.formatWithAlpha(
        ColorSpaceController.parseToOklch(ring),
        FocusRingShadowResolver.#GLOW_ALPHA,
      );
      layers.push(`0 0 ${String(width * 4)}px ${String(ringEnd)}px ${glow}`);
    }
    return layers.join(", ");
  }

  /**
   * Ring drawn entirely inside the element, for items that touch the edge of a clipped or scrolling
   * container (menu rows, tabs, table cells), where an outer ring would be cut off.
   */
  static resolveInset(
    focusRing: ResolvedVolouxConfig["interaction"]["focusRing"],
    schemeTokens: SchemeTokenSet,
  ): string {
    return `inset 0 0 0 ${String(focusRing.width)}px ${schemeTokens.focusRing}`;
  }
}
