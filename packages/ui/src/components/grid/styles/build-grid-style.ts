import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { GridProps } from "../types/grid-props.js";

function resolveSpacing(
  value: number | string | undefined,
  tokens: CompiledTokenSet,
): number | string | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value === "number") {
    return value;
  }
  const tokenValue = tokens.spacing[value];
  if (tokenValue !== undefined) {
    return tokenValue;
  }
  return value;
}

function resolveTemplateColumns(
  columns: number | string | undefined,
  minColumnWidth: number | string | undefined,
): string {
  if (minColumnWidth !== undefined) {
    const minStr = typeof minColumnWidth === "number" ? `${minColumnWidth}px` : minColumnWidth;
    return `repeat(auto-fit, minmax(min(100%, ${minStr}), 1fr))`;
  }
  if (typeof columns === "number") {
    const safeCount = Math.max(1, Math.floor(columns));
    return `repeat(${safeCount}, minmax(0, 1fr))`;
  }
  if (columns !== undefined) {
    return columns;
  }
  return "repeat(1, minmax(0, 1fr))";
}

function mapAlign(align: GridProps["align"]): PrimitiveStyle["alignItems"] {
  if (align === "start") {
    return "flex-start";
  }
  if (align === "end") {
    return "flex-end";
  }
  return align;
}

export function buildGridStyle(props: GridProps, tokens: CompiledTokenSet): PrimitiveStyle {
  const baseStyle: PrimitiveStyle = {
    display: "grid",
    gridTemplateColumns: resolveTemplateColumns(props.columns, props.minColumnWidth),
    gap: resolveSpacing(props.gap, tokens),
    rowGap: resolveSpacing(props.rowGap, tokens),
    columnGap: resolveSpacing(props.columnGap, tokens),
    alignItems: mapAlign(props.align),
    justifyItems: props.justify,
    gridAutoFlow: props.autoFlow,
  };

  if (props.style !== undefined) {
    return { ...baseStyle, ...props.style };
  }
  return baseStyle;
}
