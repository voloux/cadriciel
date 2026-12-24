import { BaseStyleResolver } from "@voloux/ui/core";
import { TonalFillResolver } from "@voloux/ui/tokens";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";
import type { CompiledTokenSet, SchemeTokenSet } from "@voloux/ui/tokens";

export class SortableListStyleResolver extends BaseStyleResolver<
  {
    readonly isHorizontal: boolean;
    readonly tokens: CompiledTokenSet;
    readonly fontFamily: string;
    readonly foreground: string;
    readonly style?: PrimitiveStyle | undefined;
  },
  PrimitiveStyle
> {
  static resolveListStyle(options: {
    readonly isHorizontal: boolean;
    readonly tokens: CompiledTokenSet;
    readonly fontFamily: string;
    readonly foreground: string;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "flex",
      flexDirection: options.isHorizontal ? "row" : "column",
      gap: options.tokens.spacing["2"] ?? 8,
      listStyle: "none",
      margin: 0,
      padding: 0,
      width: "100%",
      fontFamily: options.fontFamily,
      color: options.foreground,
    };
    if (options.style !== undefined) {
      return { ...base, ...options.style };
    }
    return base;
  }

  static resolveItemSurfaceState(
    isDisabled: boolean,
    isDropTarget: boolean,
  ): SurfaceInteractionState {
    if (isDisabled) {
      return "disabled";
    }
    if (isDropTarget) {
      return "selected";
    }
    return "rest";
  }

  static resolveDropIndicatorStyle(
    isDropTarget: boolean,
    dropPreviewStyle: string,
    schemeTokens: SchemeTokenSet,
  ): PrimitiveStyle {
    if (!isDropTarget || dropPreviewStyle === "line") {
      return {};
    }
    if (dropPreviewStyle === "ghost") {
      return {
        backgroundColor: TonalFillResolver.resolve(schemeTokens, "subtle", "brand"),
        opacity: 0.72,
      };
    }
    return {
      borderStyle: "dashed",
      borderColor: schemeTokens.ramps.brand.step8,
      backgroundColor: TonalFillResolver.resolve(schemeTokens, "subtle", "brand"),
    };
  }

  resolve(input: {
    readonly isHorizontal: boolean;
    readonly tokens: CompiledTokenSet;
    readonly fontFamily: string;
    readonly foreground: string;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    return SortableListStyleResolver.resolveListStyle(input);
  }
}
