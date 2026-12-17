import { BaseStyleResolver } from "@voloux/ui/core";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { StackProps } from "../types/stack_props.js";
import type { StackStyleInput } from "../types/stack_style_input.js";

export class StackStyleResolver extends BaseStyleResolver<StackStyleInput, PrimitiveStyle> {
  static resolve(input: StackStyleInput): PrimitiveStyle {
    const { props, tokens, layoutTransitions, reducedMotion } = input;
    const isHorizontal = props.direction === "horizontal";
    const reverse = props.reverse === true;

    let flexDirection: PrimitiveStyle["flexDirection"] = "column";
    if (isHorizontal) {
      flexDirection = reverse ? "row-reverse" : "row";
    } else if (reverse) {
      flexDirection = "column-reverse";
    }

    const baseStyle: PrimitiveStyle = {
      display: "flex",
      flexDirection,
      gap: StackStyleResolver.#resolveGapValue(props.gap, tokens),
      alignItems: StackStyleResolver.#mapAlign(props.align),
      justifyContent: StackStyleResolver.#mapJustify(props.justify),
      flexWrap: props.wrap === true ? "wrap" : "nowrap",
    };

    const mergedStyle: PrimitiveStyle =
      props.style !== undefined ? { ...baseStyle, ...props.style } : baseStyle;

    if (
      layoutTransitions === true &&
      reducedMotion !== true &&
      mergedStyle.transition === undefined
    ) {
      return {
        ...mergedStyle,
        transition: "gap var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
      };
    }

    return mergedStyle;
  }

  static #mapAlign(align: StackProps["align"]): PrimitiveStyle["alignItems"] {
    if (align === undefined) {
      return undefined;
    }
    if (align === "start") {
      return "flex-start";
    }
    if (align === "end") {
      return "flex-end";
    }
    return align;
  }

  static #mapJustify(justify: StackProps["justify"]): PrimitiveStyle["justifyContent"] {
    switch (justify) {
      case "start": {
        return "flex-start";
      }
      case "end": {
        return "flex-end";
      }
      case "between": {
        return "space-between";
      }
      case "around": {
        return "space-around";
      }
      case "evenly": {
        return "space-evenly";
      }
      case "center": {
        return "center";
      }
      case undefined: {
        return undefined;
      }
    }
  }

  static #resolveGapValue(
    gap: number | string | undefined,
    tokens: CompiledTokenSet,
  ): number | string | undefined {
    if (gap === undefined) {
      return undefined;
    }
    if (typeof gap === "number") {
      return gap;
    }
    const tokenVal = tokens.spacing[gap];
    if (tokenVal !== undefined) {
      return tokenVal;
    }
    return gap;
  }

  resolve(input: StackStyleInput): PrimitiveStyle {
    return StackStyleResolver.resolve(input);
  }
}
