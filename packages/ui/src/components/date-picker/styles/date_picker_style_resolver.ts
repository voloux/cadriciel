import { TextScaleResolver } from "@voloux/ui/tokens";

import {
  FittedWidthStyleResolver,
  FontWeightStyleResolver,
  InputSurfaceStyleResolver,
  SurfaceEffectsResolver,
} from "../../../shared/index.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";
import type { CompiledTokenSet, SchemeTokenSet } from "@voloux/ui/tokens";

export class DatePickerStyleResolver {
  static resolveWidth(tokens: CompiledTokenSet): number {
    return TextScaleResolver.resolveRoom(tokens, 240);
  }

  static resolveWrapperStyle(
    tokens: CompiledTokenSet,
    uiFontFamily: string,
    style?: PrimitiveStyle,
  ): PrimitiveStyle {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "inline-flex",
      flexDirection: "column",
      ...FittedWidthStyleResolver.resolve(DatePickerStyleResolver.resolveWidth(tokens)),
      fontFamily: uiFontFamily,
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }

  static resolveFrameState(options: {
    readonly isDisabled: boolean;
    readonly inputFocused: boolean;
    readonly open: boolean;
    readonly isInvalid: boolean;
  }): SurfaceInteractionState {
    if (options.isDisabled) {
      return "disabled";
    }
    if (options.inputFocused || options.open) {
      return "focus";
    }
    if (options.isInvalid) {
      return "invalid";
    }
    return "rest";
  }

  static resolveInputPadding(tokens: CompiledTokenSet): number {
    return tokens.spacing["2.5"] ?? 10;
  }

  static resolveInputSurfaceStyle(options: {
    readonly config: ResolvedVolouxConfig;
    readonly tokens: CompiledTokenSet;
    readonly schemeTokens: SchemeTokenSet;
    readonly frameState: SurfaceInteractionState;
    readonly isInvalid: boolean;
    readonly isBorderless: boolean;
  }): PrimitiveStyle {
    return {
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      minHeight: options.tokens.controlHeights.md,
      paddingInline: DatePickerStyleResolver.resolveInputPadding(options.tokens),
      gap: options.tokens.spacing["2"] ?? 8,
      borderWidth: options.isBorderless ? 0 : undefined,
      cursor: options.frameState === "disabled" ? undefined : "text",
      boxSizing: "border-box",
      ...InputSurfaceStyleResolver.resolveSurfaceStyle(options.config, options.schemeTokens, {
        emphasis: options.config.defaults.input.emphasis,
        state: options.frameState,
        invalid: options.isInvalid,
        borderless: options.isBorderless,
      }),
    };
  }

  static resolveInputRadius(
    tokens: CompiledTokenSet,
    shape: ResolvedVolouxConfig["defaults"]["input"]["shape"],
  ): number {
    return InputSurfaceStyleResolver.resolveRadius(tokens, shape);
  }

  static resolveFontWeights(config: ResolvedVolouxConfig): {
    readonly medium: NonNullable<PrimitiveStyle["fontWeight"]>;
    readonly semibold: NonNullable<PrimitiveStyle["fontWeight"]>;
  } {
    return {
      medium: FontWeightStyleResolver.resolve(config.typography.weights.medium),
      semibold: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
    };
  }

  static resolveFocusRingShadow(
    config: ResolvedVolouxConfig,
    schemeTokens: SchemeTokenSet,
  ): string {
    return SurfaceEffectsResolver.resolveFocusRingShadow(
      config.interaction.focusRing,
      schemeTokens,
    );
  }

  static resolvePopoverAnimation(options: {
    readonly reducedMotion: boolean;
    readonly phase: string;
    readonly isNativeSheet: boolean;
  }): string | undefined {
    if (options.reducedMotion) {
      return undefined;
    }
    if (options.phase === "exiting") {
      return options.isNativeSheet
        ? "vx-slide-down-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
        : "vx-scale-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards";
    }
    return options.isNativeSheet
      ? "vx-slide-up var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
      : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
  }
}
