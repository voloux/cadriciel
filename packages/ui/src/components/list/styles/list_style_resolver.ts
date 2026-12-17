import { BaseStyleResolver } from "@voloux/ui/core";
import { ColorSpaceController } from "@voloux/ui/tokens";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SchemeTokenSet } from "@voloux/ui/tokens";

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
    const base: PrimitiveStyle = {
      position: "relative",
      height: options.isHorizontal ? options.explicitViewportHeight : options.viewportHeight,
      width: "100%",
      overflowY: options.isHorizontal ? "hidden" : "auto",
      overflowX: options.isHorizontal ? "auto" : "hidden",
      boxSizing: "border-box",
    };
    if (options.style !== undefined) {
      return { ...base, ...options.style };
    }
    return base;
  }

  static resolveSectionHeaderBackground(schemeTokens: SchemeTokenSet): string {
    return ColorSpaceController.formatWithAlpha(
      ColorSpaceController.parseToOklch(schemeTokens.ramps.neutral.step2),
      0.85,
    );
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
