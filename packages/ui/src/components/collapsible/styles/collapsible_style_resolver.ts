import { BaseStyleResolver } from "@voloux/ui/core";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SchemeTokenSet } from "@voloux/ui/tokens";

export class CollapsibleStyleResolver extends BaseStyleResolver<
  {
    readonly config: ResolvedVolouxConfig;
    readonly schemeTokens: SchemeTokenSet;
    readonly style?: PrimitiveStyle | undefined;
  },
  PrimitiveStyle
> {
  static resolveRootStyle(options: {
    readonly config: ResolvedVolouxConfig;
    readonly schemeTokens: SchemeTokenSet;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      width: "100%",
      fontFamily:
        options.config.typography.fontFamily[options.config.typography.roles.ui].join(", "),
      color: options.schemeTokens.foreground,
    };
    if (options.style !== undefined) {
      return { ...base, ...options.style };
    }
    return base;
  }

  resolve(input: {
    readonly config: ResolvedVolouxConfig;
    readonly schemeTokens: SchemeTokenSet;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    return CollapsibleStyleResolver.resolveRootStyle(input);
  }
}
