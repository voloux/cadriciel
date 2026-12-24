import { BackdropColorResolver } from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { FontWeightStyleResolver, SurfaceEffectsResolver } from "../../../shared/index.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SchemeTokenSet } from "@voloux/ui/tokens";

import type { DataTableColumnDescriptor } from "../types/data_table_column_descriptor.js";
import type { DataTablePinLayout } from "../types/data_table_pin_layout.js";

export class DataTableStyleResolver {
  static resolveContainerStyle(style?: PrimitiveStyle): PrimitiveStyle {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      width: "100%",
      boxSizing: "border-box",
      overflow: "hidden",
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }

  static resolveFocusRingShadow(
    config: ResolvedVolouxConfig,
    schemeTokens: SchemeTokenSet,
  ): string {
    return SurfaceEffectsResolver.resolveFocusRingShadow(
      config.interaction.focusRing,
      schemeTokens,
    );
  }

  static resolveFontWeights(config: ResolvedVolouxConfig): {
    readonly medium: NonNullable<PrimitiveStyle["fontWeight"]>;
    readonly semibold: NonNullable<PrimitiveStyle["fontWeight"]>;
  } {
    return {
      medium: FontWeightStyleResolver.resolve(config.typography.weights.medium),
      semibold: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
    };
  }

  static resolvePinnedStyle(options: {
    readonly col: DataTableColumnDescriptor;
    readonly isHeader: boolean;
    readonly rowBgColor?: string | undefined;
    readonly pinLayout: DataTablePinLayout;
    readonly showLeftShadow: boolean;
    readonly showRightShadow: boolean;
    readonly dirSign: -1 | 1;
    readonly scheme: "light" | "dark";
    readonly schemeTokens: SchemeTokenSet;
  }): PrimitiveStyle {
    const {
      col,
      isHeader,
      rowBgColor,
      pinLayout,
      showLeftShadow,
      showRightShadow,
      dirSign,
      scheme,
      schemeTokens,
    } = options;
    const pinnedShadowColor = scheme === "dark" ? "rgba(0, 0, 0, 0.45)" : "rgba(0, 0, 0, 0.12)";
    const resolvedRowBg =
      rowBgColor === undefined || rowBgColor === "transparent"
        ? BackdropColorResolver.resolve(schemeTokens)
        : rowBgColor;
    const bgColor = isHeader ? TonalFillResolver.resolve(schemeTokens) : resolvedRowBg;

    if (col.pinned === "left") {
      return {
        position: "sticky",
        insetInlineStart: pinLayout.leftOffsets.get(col.id) ?? 0,
        zIndex: isHeader ? 3 : 2,
        backgroundColor: bgColor,
        boxShadow:
          col.id === pinLayout.lastLeftPinnedId && showLeftShadow
            ? `${String(4 * dirSign)}px 0 8px -2px ${pinnedShadowColor}`
            : undefined,
      };
    }

    if (col.pinned === "right") {
      return {
        position: "sticky",
        insetInlineEnd: pinLayout.rightOffsets.get(col.id) ?? 0,
        zIndex: isHeader ? 3 : 2,
        backgroundColor: bgColor,
        boxShadow:
          col.id === pinLayout.firstRightPinnedId && showRightShadow
            ? `${String(-4 * dirSign)}px 0 8px -2px ${pinnedShadowColor}`
            : undefined,
      };
    }

    return {};
  }
}
