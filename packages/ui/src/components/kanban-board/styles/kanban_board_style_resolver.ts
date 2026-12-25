import { BaseStyleResolver } from "@voloux/ui/core";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { ComponentTokenOverrideResolver } from "../../../shared/index.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet, SchemeTokenSet } from "@voloux/ui/tokens";

export class KanbanBoardStyleResolver extends BaseStyleResolver<
  {
    readonly tokens: CompiledTokenSet;
    readonly fontFamily: string;
    readonly foreground: string;
    readonly style?: PrimitiveStyle | undefined;
  },
  PrimitiveStyle
> {
  static resolveBoardStyle(options: {
    readonly tokens: CompiledTokenSet;
    readonly fontFamily: string;
    readonly foreground: string;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "flex",
      flexDirection: "row",
      alignItems: "flex-start",
      gap: options.tokens.spacing["4"] ?? 16,
      overflowX: "auto",
      width: "100%",
      fontFamily: options.fontFamily,
      color: options.foreground,
    };
    if (options.style !== undefined) {
      return { ...base, ...options.style };
    }
    return base;
  }

  static resolveCardDropStyle(
    isDropBefore: boolean,
    dropPreviewStyle: string,
    tokens: CompiledTokenSet,
    schemeTokens: SchemeTokenSet,
  ): PrimitiveStyle {
    if (!isDropBefore) {
      return {};
    }
    if (dropPreviewStyle === "line") {
      return {
        borderWidth: 0,
        borderTopWidth: 2,
        borderTopColor: schemeTokens.ramps.brand.step9,
        borderStyle: "solid",
        paddingTop: tokens.spacing["1"] ?? 4,
      };
    }
    if (dropPreviewStyle === "ghost") {
      return {
        backgroundColor: TonalFillResolver.resolve(schemeTokens, "subtle", "brand"),
        borderRadius: ComponentTokenOverrideResolver.resolvePartRadius(tokens, "cardRadius", "md"),
        paddingTop: tokens.spacing["1"] ?? 4,
      };
    }
    return {
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: schemeTokens.ramps.brand.step8,
      borderRadius: ComponentTokenOverrideResolver.resolvePartRadius(tokens, "cardRadius", "md"),
      backgroundColor: TonalFillResolver.resolve(schemeTokens, "subtle", "brand"),
      paddingTop: tokens.spacing["1"] ?? 4,
    };
  }

  resolve(input: {
    readonly tokens: CompiledTokenSet;
    readonly fontFamily: string;
    readonly foreground: string;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    return KanbanBoardStyleResolver.resolveBoardStyle(input);
  }
}
