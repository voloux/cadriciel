import { SurfaceRecipeController } from "@voloux/ui/surface";
import { ColorSpaceController, ContrastGuardModel } from "@voloux/ui/tokens";

import { BorderStyleResolver } from "../../../shared/index.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ButtonGroupEdgeInput } from "../types/button_group_edge_input.js";
import type { ButtonGroupItemStyleInput } from "../types/button_group_item_style_input.js";
import type { ButtonGroupItemStyles } from "../types/button_group_item_styles.js";

/**
 * Joins a button to its neighbors in an attached `ButtonGroup`: only the outer corners of the group
 * are rounded, shared borders overlap, and buttons without a visible border get a separator.
 */
export class ButtonGroupItemStyleResolver {
  /** Contrast with the fill from which a border reads as an edge between two buttons. */
  static readonly #VISIBLE_EDGE_RATIO = 1.15;
  static readonly #SEPARATOR_OPACITY = 0.25;

  static resolve(input: ButtonGroupItemStyleInput): ButtonGroupItemStyles {
    const { group, height, isActive, radius } = input;
    const position = group?.attached === true ? group.position : undefined;
    if (group === null || position === undefined) {
      return {
        isJoined: false,
        radius,
        containerStyle: {},
        cornerStyle: {},
        separatorStyle: undefined,
      };
    }

    const isVertical = group.orientation === "vertical";
    const follows = position === "middle" || position === "last";
    const { borderWidth, isBorderVisible } = ButtonGroupItemStyleResolver.#resolveEdge(input);
    const overlap = follows ? -borderWidth : 0;
    const { width: separatorWidth, ...separator } =
      ButtonGroupItemStyleResolver.resolveSeparator(input);

    return {
      isJoined: true,
      radius: position === "only" ? radius : 0,
      containerStyle: {
        position: "relative",
        zIndex: isActive ? 1 : 0,
        ...(isVertical
          ? { width: "100%", marginTop: overlap }
          : // The buttons of a group with a given width share it.
            { minWidth: 0, flexGrow: 1, flexShrink: 1, marginInlineStart: overlap }),
      },
      cornerStyle: ButtonGroupItemStyleResolver.#resolveCorners(
        position,
        isVertical,
        Math.min(radius, height / 2),
      ),
      separatorStyle:
        follows && !isBorderVisible && input.emphasis !== "ghost"
          ? {
              position: "absolute",
              insetInlineStart: 0,
              top: 0,
              ...(isVertical
                ? { insetInlineEnd: 0, height: separatorWidth }
                : { bottom: 0, width: separatorWidth }),
              ...separator,
              pointerEvents: "none",
            }
          : undefined,
    };
  }

  /** Line between two buttons: their border if it stands out from the fill, else a faint line. */
  static resolveSeparator(input: ButtonGroupEdgeInput): {
    readonly backgroundColor: string;
    readonly opacity: number;
    readonly width: number;
  } {
    const { borderColor, borderWidth, inkColor, isBorderVisible } =
      ButtonGroupItemStyleResolver.#resolveEdge(input);
    return isBorderVisible
      ? { backgroundColor: borderColor, opacity: 1, width: borderWidth }
      : {
          backgroundColor: inkColor,
          opacity: ButtonGroupItemStyleResolver.#SEPARATOR_OPACITY,
          width: BorderStyleResolver.resolveWidth(input.tokens),
        };
  }

  static #resolveCorners(
    position: "only" | "first" | "middle" | "last",
    isVertical: boolean,
    radius: number,
  ): PrimitiveStyle {
    if (position === "first") {
      return isVertical
        ? { borderStartStartRadius: radius, borderStartEndRadius: radius }
        : { borderStartStartRadius: radius, borderEndStartRadius: radius };
    }
    if (position === "last") {
      return isVertical
        ? { borderEndStartRadius: radius, borderEndEndRadius: radius }
        : { borderStartEndRadius: radius, borderEndEndRadius: radius };
    }
    return {};
  }

  static #resolveEdge(input: ButtonGroupEdgeInput): {
    readonly borderColor: string;
    readonly borderWidth: number;
    readonly inkColor: string;
    readonly isBorderVisible: boolean;
  } {
    const { tokens, schemeTokens, emphasis, tone, fill } = input;
    const recipe = SurfaceRecipeController.resolve(tokens, {
      tier: "raised",
      emphasis,
      tone,
      state: "rest",
      scheme: schemeTokens.scheme,
    });
    const inkColor = fill?.color ?? recipe.foregroundColor;
    const { borderColor } = recipe;
    if (emphasis === "ghost") {
      return { borderColor, borderWidth: 0, inkColor, isBorderVisible: false };
    }
    const borderWidth = recipe.borderStyle === "none" ? 0 : recipe.borderWidth;
    const background = ButtonGroupItemStyleResolver.#paint(
      fill?.backgroundColor ?? recipe.backgroundColor,
      schemeTokens.canvas,
    );
    const isBorderVisible =
      borderWidth > 0 &&
      new ContrastGuardModel().computeWcagRatio(
        ButtonGroupItemStyleResolver.#paint(borderColor, background),
        background,
      ) >= ButtonGroupItemStyleResolver.#VISIBLE_EDGE_RATIO;
    return { borderColor, borderWidth, inkColor, isBorderVisible };
  }

  static #paint(color: string, backdrop: string): string {
    return color === "transparent" ? backdrop : ColorSpaceController.compositeOver(color, backdrop);
  }
}
