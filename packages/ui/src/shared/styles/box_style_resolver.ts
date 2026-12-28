import { InteractiveSurfaceController } from "@voloux/ui/surface";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { BoxStyles } from "../types/box_styles.js";

/**
 * Splits the style of an app for a component of several boxes, so that it acts as on a single one.
 * On the painted box alone, a margin would enlarge the press area, and `flex`, `alignSelf`, or
 * `position` would refer to the box around it instead of the app's layout.
 */
export class BoxStyleResolver {
  static readonly #UNSTYLED: BoxStyles = { outer: {}, fill: {}, surface: {} };
  static readonly #LENGTH = /^-?\d*\.?\d+(?:[a-z]+|%)$/iu;

  static split(style: PrimitiveStyle | undefined): BoxStyles {
    if (style === undefined) {
      return BoxStyleResolver.#UNSTYLED;
    }
    const entries = Object.entries(style).filter(([, value]) => value !== undefined);
    const outer: PrimitiveStyle = Object.fromEntries(
      entries.filter(([key, value]) => InteractiveSurfaceController.isLayoutStyle(key, value)),
    );
    const surface: PrimitiveStyle = Object.fromEntries(
      entries.filter(([key, value]) => !InteractiveSurfaceController.isLayoutStyle(key, value)),
    );
    return { outer, fill: BoxStyleResolver.#resolveFill(outer), surface };
  }

  /**
   * The width of a component that fills its container. A plain `100%` would push it out of the
   * container by the margins that the app gives.
   */
  static resolveFullWidth(outer: PrimitiveStyle): PrimitiveStyle {
    const { margin, marginInline = margin } = outer;
    const sides = [
      outer.marginInlineStart ?? outer.marginLeft ?? marginInline,
      outer.marginInlineEnd ?? outer.marginRight ?? marginInline,
    ]
      .map((side) => (typeof side === "number" ? `${String(side)}px` : side))
      .filter(
        (side) => side !== undefined && BoxStyleResolver.#LENGTH.test(side) && side !== "0px",
      );
    return { width: sides.length === 0 ? "100%" : `calc(${["100%", ...sides].join(" - ")})` };
  }

  static #resolveFill(outer: PrimitiveStyle): PrimitiveStyle {
    const height: PrimitiveStyle = outer.height === undefined ? {} : { height: "100%" };
    if (outer.width !== undefined) {
      return { ...height, width: "100%" };
    }
    return InteractiveSurfaceController.canStretch(outer) ? { ...height, flexGrow: 1 } : height;
  }
}
