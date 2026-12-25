import { BaseStyleResolver } from "@voloux/ui/core";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import { BorderStyleResolver, estimateWordWidth } from "../../../shared/index.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";
import type { CompiledTokenSet, SchemeTokenSet } from "@voloux/ui/tokens";

import type { SortableItem } from "../types/sortable_item.js";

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
      // Items without room for their words go on in the next row.
      flexWrap: options.isHorizontal ? "wrap" : undefined,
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

  /**
   * The room that an item of a horizontal list needs for its longest word, next to the grip and the
   * two buttons that move it.
   */
  static resolveItemContentWidth(item: SortableItem, tokens: CompiledTokenSet): number {
    const { sm, xs } = tokens.typography;
    const buttonsWidth =
      2 * TextScaleResolver.resolveRoom(tokens, 28) + (tokens.spacing["0.5"] ?? 2);
    const gripWidth = TextScaleResolver.resolve(tokens, 20) + (tokens.spacing["2.5"] ?? 10);
    const edge = (tokens.spacing["3"] ?? 12) + BorderStyleResolver.resolveWidth(tokens);
    const labelWidth = Math.max(
      estimateWordWidth(item.label, sm.fontSize),
      estimateWordWidth(item.description, xs.fontSize),
    );
    return 2 * edge + gripWidth + labelWidth + (tokens.spacing["3"] ?? 12) + buttonsWidth;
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
