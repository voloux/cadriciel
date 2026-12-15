import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { StackProps } from "../types/stack-props.js";

function mapAlign(align: StackProps["align"]): PrimitiveStyle["alignItems"] {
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

function mapJustify(justify: StackProps["justify"]): PrimitiveStyle["justifyContent"] {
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

function resolveGapValue(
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

export function buildStackStyle(
  props: StackProps,
  tokens: CompiledTokenSet,
  _writingDirection?: "ltr" | "rtl",
): PrimitiveStyle {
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
    gap: resolveGapValue(props.gap, tokens),
    alignItems: mapAlign(props.align),
    justifyContent: mapJustify(props.justify),
    flexWrap: props.wrap === true ? "wrap" : "nowrap",
  };

  if (props.style !== undefined) {
    return { ...baseStyle, ...props.style };
  }
  return baseStyle;
}
