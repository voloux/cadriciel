import { BaseStyleResolver } from "@voloux/ui/core";
import { TonalFillResolver } from "@voloux/ui/tokens";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SchemeTokenSet } from "@voloux/ui/tokens";

import type { TreeViewDropPosition } from "../types/tree_view_drop_position.js";

export class TreeViewStyleResolver extends BaseStyleResolver<
  { readonly style?: PrimitiveStyle | undefined },
  PrimitiveStyle
> {
  static resolveContainerStyle(style?: PrimitiveStyle): PrimitiveStyle {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      width: "100%",
      boxSizing: "border-box",
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }

  static resolveDropIndicatorStyle(
    position: TreeViewDropPosition | null,
    schemeTokens: SchemeTokenSet,
  ): PrimitiveStyle {
    if (position === "before") {
      return {
        borderTopWidth: 2,
        borderTopStyle: "solid",
        borderTopColor: schemeTokens.ramps.brand.step9,
      };
    }
    if (position === "after") {
      return {
        borderBottomWidth: 2,
        borderBottomStyle: "solid",
        borderBottomColor: schemeTokens.ramps.brand.step9,
      };
    }
    if (position === "inside") {
      return {
        backgroundColor: TonalFillResolver.resolve(schemeTokens, "subtle", "brand"),
        boxShadow: `inset 0 0 0 1.5px ${schemeTokens.ramps.brand.step9}`,
      };
    }
    return {};
  }

  static resolveRowBackground(
    isSelected: boolean,
    isHovered: boolean,
    schemeTokens: SchemeTokenSet,
  ): string {
    if (isSelected) {
      return TonalFillResolver.resolve(schemeTokens, "subtle", "brand");
    }
    if (isHovered) {
      return TonalFillResolver.resolve(schemeTokens);
    }
    return "transparent";
  }

  static resolveRowCursor(isDisabled: boolean, isDragging: boolean): PrimitiveStyle["cursor"] {
    if (isDisabled) {
      return "not-allowed";
    }
    if (isDragging) {
      return "grabbing";
    }
    return "pointer";
  }

  resolve(input: { readonly style?: PrimitiveStyle | undefined }): PrimitiveStyle {
    return TreeViewStyleResolver.resolveContainerStyle(input.style);
  }
}
