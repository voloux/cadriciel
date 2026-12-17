import { BaseStyleResolver } from "@voloux/ui/core";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

export class CardStyleResolver extends BaseStyleResolver<
  {
    readonly isInteractive: boolean;
    readonly isDisabled: boolean;
    readonly style?: PrimitiveStyle | undefined;
  },
  PrimitiveStyle
> {
  static resolveSurfaceStyle(options: {
    readonly isInteractive: boolean;
    readonly isDisabled: boolean;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      position: "relative",
      overflow: "hidden",
      boxSizing: "border-box",
      outline: "none",
      ...(options.isInteractive && !options.isDisabled ? { cursor: "pointer" } : {}),
    };
    if (options.style !== undefined) {
      return { ...base, ...options.style };
    }
    return base;
  }

  resolve(input: {
    readonly isInteractive: boolean;
    readonly isDisabled: boolean;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    return CardStyleResolver.resolveSurfaceStyle(input);
  }
}
