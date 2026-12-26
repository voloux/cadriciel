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
    const trimmedDelta = delta.trim();
    if (deltaTone === "success" || trimmedDelta.startsWith("+")) {
      return "graph-up-arrow";
    }
    if (deltaTone === "danger" || trimmedDelta.startsWith("-")) {
      return "graph-down-arrow";
    }
    return null;
  }

  resolve(input: {
    readonly interactive: boolean;
    readonly tokens: CompiledTokenSet;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    return StatCardStyleResolver.resolveCardStyle(input);
  }
}
