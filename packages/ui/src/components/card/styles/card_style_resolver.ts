import { BaseStyleResolver } from "@voloux/ui/core";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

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

  /** The header or footer row. A lone `Stack` fills it, so its own `justify` takes effect. */
  static resolveSlotStyle(isLoneStack: boolean, tokens: CompiledTokenSet): PrimitiveStyle {
    return isLoneStack
      ? { display: "flex", flexDirection: "column" }
      : {
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: tokens.spacing["2"] ?? 8,
        };
  }

  resolve(input: {
    readonly isInteractive: boolean;
    readonly isDisabled: boolean;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    return CardStyleResolver.resolveSurfaceStyle(input);
  }
}
