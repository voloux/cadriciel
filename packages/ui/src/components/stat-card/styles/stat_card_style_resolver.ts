import { BaseStyleResolver } from "@voloux/ui/core";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet, SemanticTone } from "@voloux/ui/tokens";

export class StatCardStyleResolver extends BaseStyleResolver<
  {
    readonly interactive: boolean;
    readonly tokens: CompiledTokenSet;
    readonly style?: PrimitiveStyle | undefined;
  },
  PrimitiveStyle
> {
  static resolveCardStyle(options: {
    readonly interactive: boolean;
    readonly tokens: CompiledTokenSet;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "flex",
      flexDirection: "column",
      gap: options.tokens.spacing["2.5"] ?? 10,
      padding: options.tokens.spacing["4"] ?? 16,
      boxSizing: "border-box",
      width: "100%",
      flexGrow: 1,
      ...(options.interactive ? { cursor: "pointer" } : {}),
    };
    if (options.style !== undefined) {
      return { ...base, ...options.style };
    }
    return base;
  }

  static resolveDeltaTrendIcon(
    delta: string | undefined,
    deltaTone: SemanticTone,
  ): "graph-up-arrow" | "graph-down-arrow" | null {
    if (delta === undefined) {
      return null;
    }
    // Some languages write a real minus sign, and Arabic and Hebrew a direction mark before it.
    const sign = /^[\s\u061C\u200E\u200F]*([+\u2212-])/u.exec(delta)?.[1];
    if (sign !== undefined) {
      return sign === "+" ? "graph-up-arrow" : "graph-down-arrow";
    }
    if (deltaTone === "success") {
      return "graph-up-arrow";
    }
    return deltaTone === "danger" ? "graph-down-arrow" : null;
  }

  resolve(input: {
    readonly interactive: boolean;
    readonly tokens: CompiledTokenSet;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    return StatCardStyleResolver.resolveCardStyle(input);
  }
}
