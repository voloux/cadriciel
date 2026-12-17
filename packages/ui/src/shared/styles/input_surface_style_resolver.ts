import { BaseStyleResolver } from "@voloux/ui/core";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceEmphasis, SurfaceInteractionState } from "@voloux/ui/surface";
import type { CompiledTokenSet, SchemeTokenSet } from "@voloux/ui/tokens";

import type { InputSurfaceStyleInput } from "../types/input_surface_style_input.js";

export class InputSurfaceStyleResolver extends BaseStyleResolver<
  InputSurfaceStyleInput,
  PrimitiveStyle
> {
  static resolveSurfaceStyle(
    config: ResolvedVolouxConfig,
    schemeTokens: SchemeTokenSet,
    options: {
      readonly emphasis: SurfaceEmphasis;
      readonly state: SurfaceInteractionState;
      readonly invalid: boolean;
      readonly borderless: boolean;
    },
  ): PrimitiveStyle {
    if (config.defaults.input.fill !== "surface" || options.emphasis !== "outline") {
      return {};
    }
    if (options.invalid || options.borderless) {
      return { backgroundColor: schemeTokens.surface };
    }
    const isActiveEdge =
      options.state === "hover" || options.state === "focus" || options.state === "press";
    return {
      backgroundColor: schemeTokens.surface,
      borderColor: isActiveEdge ? schemeTokens.foregroundMuted : schemeTokens.borderStrong,
    };
  }

  static resolveRadius(
    tokens: CompiledTokenSet,
    shape: "rounded" | "pill" | "sharp",
    multiline?: boolean,
  ): number {
    if (shape === "pill") {
      return multiline === true ? tokens.radii.xl : tokens.radii.full;
    }
    if (shape === "sharp") {
      return 0;
    }
    return tokens.radii.md;
  }

  resolve(input: InputSurfaceStyleInput): PrimitiveStyle {
    return InputSurfaceStyleResolver.resolveSurfaceStyle(input.config, input.schemeTokens, {
      emphasis: input.emphasis,
      state: input.state,
      invalid: input.invalid,
      borderless: input.borderless,
    });
  }
}
