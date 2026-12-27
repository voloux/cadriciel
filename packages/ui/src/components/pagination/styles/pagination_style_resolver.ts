import { TextScaleResolver } from "@voloux/ui/tokens";

import {
  BorderStyleResolver,
  FontWeightStyleResolver,
  InputSurfaceStyleResolver,
} from "../../../shared/index.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet, SchemeTokenSet } from "@voloux/ui/tokens";

import type { PaginationMetrics } from "../types/pagination_metrics.js";

export class PaginationStyleResolver {
  static resolveRootStyle(options: {
    readonly tokens: CompiledTokenSet;
    readonly fontFamily: string;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: options.tokens.spacing["2"] ?? 8,
      fontFamily: options.fontFamily,
    };
    if (options.style !== undefined) {
      return { ...base, ...options.style };
    }
    return base;
  }

  static resolveMetrics(tokens: CompiledTokenSet): PaginationMetrics {
    return {
      buttonSize: tokens.controlHeights.sm,
      gap: tokens.spacing["1"] ?? 4,
      // As wide as the digits of wide fonts. Page buttons give in where a font has even wider ones.
      digitWidth: 0.66 * tokens.typography.sm.fontSize,
      inset: 2 * ((tokens.spacing["2"] ?? 8) + BorderStyleResolver.resolveWidth(tokens)),
    };
  }

  static resolveJumpState(options: {
    readonly isDisabled: boolean;
    readonly jumpFocused: boolean;
  }): "disabled" | "focus" | "rest" {
    if (options.isDisabled) {
      return "disabled";
    }
    if (options.jumpFocused) {
      return "focus";
    }
    return "rest";
  }

  static resolveJumpPadding(tokens: CompiledTokenSet): number {
    return tokens.spacing["2"] ?? 8;
  }

  static resolveJumpFrameStyle(options: {
    readonly tokens: CompiledTokenSet;
    readonly config: ResolvedVolouxConfig;
    readonly schemeTokens: SchemeTokenSet;
    readonly buttonSize: number;
    readonly jumpState: "disabled" | "focus" | "rest";
  }): PrimitiveStyle {
    return {
      display: "inline-flex",
      alignItems: "center",
      width: TextScaleResolver.resolveRoom(options.tokens, 56),
      height: options.buttonSize,
      paddingInline: PaginationStyleResolver.resolveJumpPadding(options.tokens),
      boxSizing: "border-box",
      ...InputSurfaceStyleResolver.resolveSurfaceStyle(options.config, options.schemeTokens, {
        emphasis: options.config.defaults.input.emphasis,
        state: options.jumpState,
        invalid: false,
        borderless: false,
      }),
    };
  }

  static resolveFontWeights(config: ResolvedVolouxConfig): {
    readonly regular: NonNullable<PrimitiveStyle["fontWeight"]>;
    readonly medium: NonNullable<PrimitiveStyle["fontWeight"]>;
    readonly semibold: NonNullable<PrimitiveStyle["fontWeight"]>;
  } {
    return {
      regular: FontWeightStyleResolver.resolve(config.typography.weights.regular),
      medium: FontWeightStyleResolver.resolve(config.typography.weights.medium),
      semibold: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
    };
  }
}
