import { BaseStyleResolver } from "@voloux/ui/core";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { GridProps } from "../types/grid_props.js";
import type { GridStyleInput } from "../types/grid_style_input.js";

export class GridStyleResolver extends BaseStyleResolver<GridStyleInput, PrimitiveStyle> {
  static resolve(input: GridStyleInput): PrimitiveStyle {
    const { props, tokens, layoutTransitions, reducedMotion } = input;
    const resolvedGap = GridStyleResolver.#resolveSpacing(props.gap, tokens);
    const resolvedRowGap = GridStyleResolver.#resolveSpacing(props.rowGap, tokens);
    const resolvedColumnGap = GridStyleResolver.#resolveSpacing(props.columnGap, tokens);
    const hasAxisGap = resolvedRowGap !== undefined || resolvedColumnGap !== undefined;

    let gapStyle: PrimitiveStyle = {};
    if (hasAxisGap) {
      const effectiveRowGap = resolvedRowGap ?? resolvedGap;
      const effectiveColumnGap = resolvedColumnGap ?? resolvedGap;
      gapStyle = {
        ...(effectiveRowGap !== undefined ? { rowGap: effectiveRowGap } : {}),
        ...(effectiveColumnGap !== undefined ? { columnGap: effectiveColumnGap } : {}),
      };
    } else if (resolvedGap !== undefined) {
      gapStyle = { gap: resolvedGap };
    }

    const baseStyle: PrimitiveStyle = {
      display: "grid",
      gridTemplateColumns: GridStyleResolver.#resolveTemplateColumns(
        props.columns,
        props.minColumnWidth,
      ),
      ...gapStyle,
      ...(props.align !== undefined
        ? { alignItems: GridStyleResolver.#mapAlign(props.align) }
        : {}),
      ...(props.justify !== undefined ? { justifyItems: props.justify } : {}),
      ...(props.autoFlow !== undefined ? { gridAutoFlow: props.autoFlow } : {}),
    };

    const mergedStyle: PrimitiveStyle =
      props.style !== undefined ? { ...baseStyle, ...props.style } : baseStyle;

    if (layoutTransitions && !reducedMotion && mergedStyle.transition === undefined) {
      return {
        ...mergedStyle,
        transition: "gap var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
      };
    }

    return mergedStyle;
  }

  static #resolveSpacing(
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

  static #resolveTemplateColumns(
    columns: number | string | undefined,
    minColumnWidth: number | string | undefined,
  ): string {
    if (minColumnWidth !== undefined) {
      const minStr =
        typeof minColumnWidth === "number" ? `${String(minColumnWidth)}px` : minColumnWidth;
      return `repeat(auto-fit, minmax(min(100%, ${minStr}), 1fr))`;
    }
    if (typeof columns === "number") {
      const safeCount = Math.max(1, Math.floor(columns));
      return `repeat(${String(safeCount)}, minmax(0, 1fr))`;
    }
    if (columns !== undefined) {
      return columns;
    }
    return "repeat(1, minmax(0, 1fr))";
  }

  static #mapAlign(align: GridProps["align"]): PrimitiveStyle["alignItems"] {
    if (align === "start") {
      return "flex-start";
    }
    if (align === "end") {
      return "flex-end";
    }
    return align;
  }

  resolve(input: GridStyleInput): PrimitiveStyle {
    return GridStyleResolver.resolve(input);
  }
}
