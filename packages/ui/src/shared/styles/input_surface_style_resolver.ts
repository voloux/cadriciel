import { BaseStyleResolver } from "@voloux/ui/core";

import { ComponentTokenOverrideResolver } from "./component_token_override_resolver.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceEmphasis, SurfaceInteractionState } from "@voloux/ui/surface";
import type { CompiledTokenSet, SchemeTokenSet } from "@voloux/ui/tokens";

import type { InputSurfaceStyleInput } from "../types/input_surface_style_input.js";
import type { RadiusStep } from "../types/radius_step.js";

export class InputSurfaceStyleResolver extends BaseStyleResolver<
  InputSurfaceStyleInput,
  PrimitiveStyle
> {
  /** Configured fill of a field, for its `SurfaceFrame` and for `useSurfaceContent`. */
  static resolveFill(config: ResolvedVolouxConfig, emphasis: SurfaceEmphasis): string | undefined {
    return emphasis === "ghost"
      ? undefined
      : ComponentTokenOverrideResolver.resolveColorToken(config.defaults.tokens.inputBg);
  }

  static resolveSurfaceStyle(
    config: ResolvedVolouxConfig,
    schemeTokens: SchemeTokenSet,
    options: {
      readonly emphasis: SurfaceEmphasis;
      readonly state: SurfaceInteractionState;
      readonly invalid: boolean;
      readonly borderless: boolean;
      readonly fill?: "recessed" | "surface" | undefined;
    },
  ): PrimitiveStyle {
    const resolvedFill = options.fill ?? config.defaults.input.fill;
    const tokenBg = InputSurfaceStyleResolver.resolveFill(config, options.emphasis);
    const baseBg = tokenBg === undefined ? {} : { backgroundColor: tokenBg };

    if (resolvedFill !== "surface" || options.emphasis !== "outline") {
      return baseBg;
    }
    if (options.invalid || options.borderless) {
      return { backgroundColor: tokenBg ?? schemeTokens.surface };
    }
    const isActiveEdge =
      options.state === "hover" || options.state === "focus" || options.state === "press";
    return {
      backgroundColor: tokenBg ?? schemeTokens.surface,
      borderColor: isActiveEdge ? schemeTokens.foregroundMuted : schemeTokens.borderStrong,
    };
  }

  static resolveRadius(
    tokens: CompiledTokenSet,
    shape: "rounded" | "pill" | "sharp",
    multiline?: boolean,
    explicitShape?: boolean,
  ): number {
    let baseRadius: number;
    if (shape === "pill") {
      baseRadius = multiline === true ? tokens.radii.xl : tokens.radii.full;
    } else if (shape === "sharp") {
      baseRadius = 0;
    } else {
      baseRadius = tokens.radii.md;
    }

    if (explicitShape === true) {
      return baseRadius;
    }
    return ComponentTokenOverrideResolver.parseRadiusToken(
      tokens.config.defaults.tokens.inputRadius,
      baseRadius,
    );
  }

  /** Radius for the text fields that components draw themselves, such as a reply or filter box. */
  static resolvePartRadius(tokens: CompiledTokenSet, step: RadiusStep = "md"): number {
    const { input, tokens: overrides } = tokens.config.defaults;
    if (overrides.inputRadius === undefined && input.shape !== "rounded") {
      return input.shape === "pill" ? tokens.radii.full : 0;
    }
    return ComponentTokenOverrideResolver.resolvePartRadius(tokens, "inputRadius", step);
  }

  resolve(input: InputSurfaceStyleInput): PrimitiveStyle {
    return InputSurfaceStyleResolver.resolveSurfaceStyle(input.config, input.schemeTokens, {
      emphasis: input.emphasis,
      state: input.state,
      invalid: input.invalid,
      borderless: input.borderless,
      fill: input.fill,
    });
  }
}
