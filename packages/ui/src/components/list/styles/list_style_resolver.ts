import { BaseStyleResolver } from "@voloux/ui/core";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { BorderStyleResolver } from "../../../shared/index.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SchemeTokenSet } from "@voloux/ui/tokens";

import type { ListRowStyleInput } from "../types/list_row_style_input.js";

export class ListStyleResolver extends BaseStyleResolver<
  {
    readonly isHorizontal: boolean;
    readonly viewportHeight: number;
    readonly explicitViewportHeight?: number | undefined;
    readonly style?: PrimitiveStyle | undefined;
  },
  PrimitiveStyle
> {
  static resolveScrollStyle(options: {
    readonly isHorizontal: boolean;
    readonly viewportHeight: number;
    readonly explicitViewportHeight?: number | undefined;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    return {
      position: "relative",
      ...ListStyleResolver.#resolveScrollHeight(options),
      width: "100%",
      overflowY: options.isHorizontal ? "hidden" : "auto",
      overflowX: options.isHorizontal ? "auto" : "hidden",
      boxSizing: "border-box",
      ...options.style,
    };
  }

  static resolveSectionHeaderBackground(schemeTokens: SchemeTokenSet): string {
    return TonalFillResolver.resolve(schemeTokens);
  }

  static resolveRowStyle(input: ListRowStyleInput): PrimitiveStyle {
    const { isFixedSize, isHorizontal, isSelectable, schemeTokens, size, tokens } = input;
    let backgroundColor: string | undefined;
    if (input.isSelected) {
      backgroundColor = TonalFillResolver.resolve(schemeTokens, "subtle", "brand");
    } else if (input.isHovered) {
      backgroundColor = TonalFillResolver.resolve(schemeTokens);
    }
    return {
      boxSizing: "border-box",
      flexShrink: 0,
      ...(isHorizontal
        ? { width: size }
        : {
            display: "flex",
            flexDirection: "column",
            justifyContent: "safe center",
            ...(isFixedSize ? { height: size, overflow: "hidden" } : { minHeight: size }),
            borderWidth: 0,
            borderStyle: "solid",
            borderBottomWidth: input.hasDivider ? BorderStyleResolver.resolveWidth(tokens) : 0,
            borderBottomColor: schemeTokens.borderSubtle,
          }),
      backgroundColor,
      ...(isSelectable ? { cursor: "pointer", userSelect: "none" } : {}),
    };
  }

  /** Stands in for rows that are not rendered. */
  static resolveSpaceStyle(size: number, isHorizontal: boolean): PrimitiveStyle {
    return { flexShrink: 0, ...(isHorizontal ? { width: size } : { height: size }) };
  }

  /** Without a height of its own, a list is as tall as its rows, up to the default height. */
  static #resolveScrollHeight(options: {
    readonly isHorizontal: boolean;
    readonly viewportHeight: number;
    readonly explicitViewportHeight?: number | undefined;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    const { explicitViewportHeight, isHorizontal, style = {}, viewportHeight } = options;
    if (isHorizontal) {
      return { height: explicitViewportHeight };
    }
    const isSizedByApp =
      explicitViewportHeight !== undefined ||
      style.height !== undefined ||
      style.maxHeight !== undefined ||
      style.flex !== undefined ||
      style.flexGrow !== undefined ||
      style.flexBasis !== undefined;
    return isSizedByApp ? { height: viewportHeight } : { maxHeight: viewportHeight };
  }

  resolve(input: {
    readonly isHorizontal: boolean;
    readonly viewportHeight: number;
    readonly explicitViewportHeight?: number | undefined;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    return ListStyleResolver.resolveScrollStyle(input);
  }
}
