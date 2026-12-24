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

  /**
   * Radius of a field. One with several lines keeps the corners of a single line, so that all
   * fields of a form look alike and large corners never cut into the text.
   */
  static resolveRadius(
    tokens: CompiledTokenSet,
    shape: "rounded" | "pill" | "sharp",
    multiline?: boolean,
    explicitShape?: boolean,
  ): number {
    let radius = tokens.radii.md;
    if (shape === "pill") {
      radius = tokens.radii.full;
    } else if (shape === "sharp") {
      radius = 0;
    }
    if (explicitShape !== true) {
      radius = ComponentTokenOverrideResolver.parseRadiusToken(
        tokens.config.defaults.tokens.inputRadius,
        radius,
      );
    }
    return multiline === true ? Math.min(radius, tokens.controlHeights.md / 2) : radius;
  }

  /** Radius of a box with `padding` around a text field that grows with its text. */
  static resolveBoxRadius(tokens: CompiledTokenSet, step: RadiusStep, padding: number): number {
    return Math.min(
      InputSurfaceStyleResolver.resolvePartRadius(tokens, step),
      tokens.controlHeights.md / 2 + padding,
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
