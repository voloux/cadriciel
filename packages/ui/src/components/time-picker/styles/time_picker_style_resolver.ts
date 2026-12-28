import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import {
  ButtonRadiusResolver,
  FontWeightStyleResolver,
  InputSurfaceStyleResolver,
  SurfaceEffectsResolver,
} from "../../../shared/index.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";
import type { CompiledTokenSet, SchemeTokenSet, SemanticTone } from "@voloux/ui/tokens";

import type { TimeSegment } from "../types/time_segment.js";

export class TimePickerStyleResolver {
  static resolveRootStyle(options: {
    readonly config: ResolvedVolouxConfig;
    readonly tokens: CompiledTokenSet;
    readonly schemeTokens: SchemeTokenSet;
    readonly isDisabled: boolean;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    const base: PrimitiveStyle = {
      display: "inline-flex",
      flexDirection: "row",
      alignItems: "center",
      width: "fit-content",
      gap: options.tokens.spacing["2"] ?? 8,
      fontFamily: options.config.typography.fontFamily.mono.join(", "),
      fontVariantNumeric: "tabular-nums",
      color: options.schemeTokens.foreground,
      opacity: options.isDisabled ? options.config.interaction.disabledOpacity : 1,
      boxSizing: "border-box",
    };
    if (options.style !== undefined) {
      return { ...base, ...options.style };
    }
    return base;
  }

  static resolveClockStyle(tokens: CompiledTokenSet): PrimitiveStyle {
    return {
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      gap: tokens.spacing["2"] ?? 8,
    };
  }

  static resolveFrameState(options: {
    readonly isDisabled: boolean;
    readonly focusedSegment: TimeSegment | null;
    readonly isInvalid: boolean;
  }): SurfaceInteractionState {
    if (options.isDisabled) {
      return "disabled";
    }
    if (options.focusedSegment !== null) {
      return "focus";
    }
    if (options.isInvalid) {
      return "invalid";
    }
    return "rest";
  }

  static resolveStepButtonStyle(
    tokens: CompiledTokenSet,
    schemeTokens: SchemeTokenSet,
  ): PrimitiveStyle {
    return {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: TextScaleResolver.resolveRoom(tokens, 32),
      height: TextScaleResolver.resolveRoom(tokens, 24),
      borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
      borderWidth: 0,
      backgroundColor: "transparent",
      color: schemeTokens.foregroundMuted,
    };
  }

  static resolveSegmentBoxStyle(options: {
    readonly config: ResolvedVolouxConfig;
    readonly tokens: CompiledTokenSet;
    readonly schemeTokens: SchemeTokenSet;
    readonly tone: SemanticTone;
    readonly isFocused: boolean;
    readonly focusVisible: boolean;
    readonly scrubbingEnabled: boolean;
    readonly reducedMotion: boolean;
    readonly semiboldWeight: NonNullable<PrimitiveStyle["fontWeight"]>;
  }): PrimitiveStyle {
    return {
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      minWidth: TextScaleResolver.resolveRoom(options.tokens, 44),
      height: TextScaleResolver.resolveRoom(options.tokens, 36),
      borderRadius: InputSurfaceStyleResolver.resolvePartRadius(options.tokens, "sm"),
      backgroundColor: options.isFocused
        ? TonalFillResolver.resolve(options.schemeTokens, "subtle", options.tone)
        : TonalFillResolver.resolve(options.schemeTokens),
      boxShadow:
        options.isFocused && options.focusVisible
          ? SurfaceEffectsResolver.resolveFocusRingShadow(
              options.config.interaction.focusRing,
              options.schemeTokens,
            )
          : undefined,
      outline: "none",
      overflow: "hidden",
      fontSize: options.tokens.typography.lg.fontSize,
      fontVariantNumeric: "tabular-nums",
      fontWeight: options.semiboldWeight,
      cursor: options.scrubbingEnabled ? "ns-resize" : undefined,
      touchAction: options.scrubbingEnabled ? "none" : undefined,
      userSelect: "none",
      transition: options.reducedMotion
        ? undefined
        : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
    };
  }

  static resolveRollAnimation(
    reducedMotion: boolean,
    direction: "up" | "down" | null,
  ): string | undefined {
    if (reducedMotion || direction === null) {
      return undefined;
    }
    return direction === "up"
      ? "vx-slide-up var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
      : "vx-slide-down var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
  }

  static resolveSemiboldWeight(
    config: ResolvedVolouxConfig,
  ): NonNullable<PrimitiveStyle["fontWeight"]> {
    return FontWeightStyleResolver.resolve(config.typography.weights.semibold);
  }
}
