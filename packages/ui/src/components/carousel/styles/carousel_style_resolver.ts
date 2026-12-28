import { BaseStyleResolver } from "@voloux/ui/core";
import { ColorSpaceController } from "@voloux/ui/tokens";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet, SchemeTokenSet } from "@voloux/ui/tokens";

export class CarouselStyleResolver extends BaseStyleResolver<
  { readonly tokens: CompiledTokenSet; readonly style?: PrimitiveStyle | undefined },
  PrimitiveStyle
> {
  static resolveRootStyle(options: {
    readonly tokens: CompiledTokenSet;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "flex",
      flexDirection: "column",
      gap: options.tokens.spacing["3"] ?? 12,
      width: "100%",
      borderRadius: options.tokens.radii.lg,
    };
    if (options.style !== undefined) {
      return { ...base, ...options.style };
    }
    return base;
  }

  static resolveControlRestBackground(schemeTokens: SchemeTokenSet): string {
    return ColorSpaceController.formatWithAlpha(
      ColorSpaceController.parseToOklch(schemeTokens.canvas),
      0.82,
    );
  }

  static resolveControlShadow(scheme: "light" | "dark"): string {
    return scheme === "dark" ? "0 2px 8px rgba(0, 0, 0, 0.4)" : "0 2px 8px rgba(0, 0, 0, 0.12)";
  }

  resolve(input: {
    readonly tokens: CompiledTokenSet;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    return CarouselStyleResolver.resolveRootStyle(input);
  }
}
