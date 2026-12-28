import { ColorSpaceController } from "@voloux/ui/tokens";

import { BackdropColorResolver } from "./backdrop_color_resolver.js";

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
   * Ring around an element, honoring `width`, `offset` (negative values move inside), and `style`.
   * `gap` is the color between element and ring: by default, that of the nearest surface.
   */
  static resolve(
    focusRing: ResolvedVolouxConfig["interaction"]["focusRing"],
    schemeTokens: SchemeTokenSet,
    gap = BackdropColorResolver.resolve(schemeTokens),
  ): string {
    const { width, offset, style } = focusRing;
    const ring = schemeTokens.focusRing;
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
   * container (menu rows, tabs, table cells), where an outer ring would be cut off. A line in the
   * page color follows it, so the ring still shows on an item filled with the brand color.
   */
  static resolveInset(
    focusRing: ResolvedVolouxConfig["interaction"]["focusRing"],
    schemeTokens: SchemeTokenSet,
  ): string {
    const { width, offset } = focusRing;
    const gapEnd = width + Math.min(width, Math.max(1, offset));
    return [
      `inset 0 0 0 ${String(width)}px ${schemeTokens.focusRing}`,
      `inset 0 0 0 ${String(gapEnd)}px ${BackdropColorResolver.resolve(schemeTokens)}`,
    ].join(", ");
  }

  /** The ring is a shadow itself. It stays in front of a shadow that an app gives. */
  static layer(ring: string | null | undefined, shadow: string | undefined): string | undefined {
    if (typeof ring !== "string" || ring === "") {
      return shadow;
    }
    return shadow === undefined || shadow === "" || shadow === "none" ? ring : `${ring}, ${shadow}`;
  }
}
