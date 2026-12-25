import { BaseStyleResolver } from "@voloux/ui/core";
import { BackdropColorResolver } from "@voloux/ui/surface";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import {
  BorderStyleResolver,
  ButtonRadiusResolver,
  FontWeightStyleResolver,
  SurfaceEffectsResolver,
} from "../../../shared/index.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { AudioPlayerStyleInput } from "../types/audio_player_style_input.js";
import type { AudioPlayerStyles } from "../types/audio_player_styles.js";

export class AudioPlayerStyleResolver extends BaseStyleResolver<
  AudioPlayerStyleInput,
  AudioPlayerStyles
> {
  static resolve(input: AudioPlayerStyleInput): AudioPlayerStyles {
    const { tokens, config, scheme, state, style } = input;
    const schemeTokens = tokens[scheme];
    const focusRingShadow = SurfaceEffectsResolver.resolveFocusRingShadow(
      config.interaction.focusRing,
      schemeTokens,
    );
    const uiFontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
    const monoFontFamily = config.typography.fontFamily.mono.join(", ");

    const baseContainerStyle: PrimitiveStyle = {
      display: "flex",
      flexDirection: state.variant === "compact" ? "row" : "column",
      // The waveform moves below the controls before it gets too short to use.
      flexWrap: state.variant === "compact" ? "wrap" : undefined,
      alignItems: state.variant === "compact" ? "center" : "stretch",
      gap: tokens.spacing["3"] ?? 12,
      padding: tokens.spacing["3"] ?? 12,
      boxSizing: "border-box",
    };

    const hoverPreviewStyle: PrimitiveStyle | undefined =
      state.hoverPreview !== null
        ? {
            position: "absolute",
            bottom: "100%",
            insetInlineStart: `${String(Math.min(95, Math.max(5, state.hoverPreview.ratio * 100)))}%`,
            transform: state.isRtl ? "translate(50%, -4px)" : "translate(-50%, -4px)",
            paddingInline: tokens.spacing["1.5"] ?? 6,
            paddingBlock: tokens.spacing["0.5"] ?? 2,
            borderRadius: tokens.radii.sm,
            backgroundColor: schemeTokens.ramps.neutral.step12,
            pointerEvents: "none",
            whiteSpace: "nowrap",
            zIndex: 3,
          }
        : undefined;

    return {
      activeWaveColor: schemeTokens.ramps.brand.step9,
      inactiveWaveColor: schemeTokens.ramps.neutral.step6,
      playIconColor: schemeTokens.ramps.brand.onSolid,
      muteIconColor: schemeTokens.foreground,
      containerStyle:
        style !== undefined ? { ...baseContainerStyle, ...style } : baseContainerStyle,
      topRowStyle: {
        display: "flex",
        flexDirection: "row",
        // The volume and speed controls move below a title that needs the whole row.
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: tokens.spacing["3"] ?? 12,
      },
      leftGroupStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing["2.5"] ?? 10,
        flexGrow: 1,
        minWidth: 0,
      },
      motionWrapStyle: { display: "inline-flex", flexShrink: 0 },
      playButtonStyle: {
        width: TextScaleResolver.resolveRoom(tokens, 36),
        height: TextScaleResolver.resolveRoom(tokens, 36),
        borderRadius: ButtonRadiusResolver.resolveRound(tokens),
        ...BorderStyleResolver.resolveSolid(tokens, schemeTokens),
        backgroundColor: schemeTokens.ramps.brand.step9,
        color: schemeTokens.ramps.brand.onSolid,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        flexShrink: 0,
      },
      playIconWrapStyle: {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        transform: state.playing ? undefined : "translateX(1px)",
      },
      metaColumnStyle: { display: "flex", flexDirection: "column", minWidth: 0 },
      titleStyle: {
        fontFamily: uiFontFamily,
        fontSize: tokens.typography.sm.fontSize,
        fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
        color: schemeTokens.foreground,
      },
      artistStyle: {
        fontFamily: uiFontFamily,
        fontSize: tokens.typography.xs.fontSize,
        color: schemeTokens.foregroundMuted,
      },
      rightGroupStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        // At full volume the thumb reaches past the end of its track.
        gap: tokens.spacing["3"] ?? 12,
        flexShrink: 0,
        marginInlineStart: "auto",
      },
      muteButtonStyle: {
        width: TextScaleResolver.resolveRoom(tokens, 28),
        height: TextScaleResolver.resolveRoom(tokens, 28),
        borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
        borderWidth: 0,
        backgroundColor: state.muteHovered
          ? TonalFillResolver.resolve(schemeTokens)
          : "transparent",
        color: schemeTokens.foreground,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        transition: state.reducedMotion
          ? undefined
          : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
      },
      volumeSliderStyle: {
        position: "relative",
        width: 60,
        height: 16,
        display: "flex",
        alignItems: "center",
        borderRadius: tokens.radii.full,
        outline: "none",
        boxShadow: state.volumeFocused ? focusRingShadow : undefined,
        cursor: "pointer",
        touchAction: "none",
      },
      volumeTrackStyle: {
        position: "relative",
        width: "100%",
        height: 4,
        borderRadius: tokens.radii.full,
        backgroundColor: TonalFillResolver.resolve(schemeTokens, "strong"),
        overflow: "hidden",
      },
      volumeFillStyle: {
        width: `${String(Math.round(state.effectiveVolume * 100))}%`,
        height: "100%",
        backgroundColor: schemeTokens.ramps.brand.step9,
        borderRadius: tokens.radii.full,
      },
      volumeThumbStyle: {
        position: "absolute",
        insetInlineStart: `${String(Math.round(state.effectiveVolume * 100))}%`,
        top: "50%",
        width: 10,
        height: 10,
        borderRadius: tokens.radii.full,
        backgroundColor: schemeTokens.ramps.brand.step9,
        borderWidth: 1.5,
        borderStyle: "solid",
        borderColor: BackdropColorResolver.resolve(schemeTokens),
        transform: state.isRtl ? "translate(50%, -50%)" : "translate(-50%, -50%)",
        pointerEvents: "none",
      },
      rateButtonStyle: {
        paddingInline: tokens.spacing["2"] ?? 8,
        height: TextScaleResolver.resolveRoom(tokens, 28),
        borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
        borderWidth: 0,
        backgroundColor: state.rateHovered
          ? TonalFillResolver.resolve(schemeTokens, "medium")
          : TonalFillResolver.resolve(schemeTokens),
        color: schemeTokens.foreground,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        transition: state.reducedMotion
          ? undefined
          : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
      },
      rateBumpStyle: {
        display: "inline-flex",
        alignItems: "center",
        animation: state.reducedMotion
          ? undefined
          : "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
      },
      rateTextStyle: {
        fontFamily: monoFontFamily,
        fontSize: tokens.typography.xs.fontSize,
        fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
        fontVariantNumeric: "tabular-nums",
        color: schemeTokens.foreground,
      },
      waveformRowStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing["3"] ?? 12,
        ...(state.variant === "compact"
          ? { flexGrow: 1, flexShrink: 1, flexBasis: TextScaleResolver.resolveRoom(tokens, 200) }
          : { flex: 1 }),
        minWidth: 0,
      },
      measuredWrapStyle: {
        flex: 1,
        minWidth: 0,
        display: "grid",
        // The waveform is as wide as this box was measured, so it must not hold the box open.
        gridTemplateColumns: "minmax(0, 1fr)",
        alignItems: "center",
      },
      waveformSliderStyle: {
        position: "relative",
        display: "flex",
        alignItems: "center",
        cursor: "pointer",
        width: "100%",
        touchAction: "none",
        borderRadius: tokens.radii.sm,
        outline: "none",
        boxShadow: state.waveformFocused ? focusRingShadow : undefined,
      },
      playheadStyle: {
        position: "absolute",
        top: 0,
        bottom: 0,
        insetInlineStart: `${String(Math.min(100, Math.max(0, state.progressRatio * 100)))}%`,
        width: 1.5,
        borderRadius: tokens.radii.full,
        backgroundColor: schemeTokens.ramps.brand.step10,
        pointerEvents: "none",
      },
      hoverPreviewStyle,
      hoverPreviewTextStyle: {
        fontFamily: monoFontFamily,
        fontSize: tokens.typography.xs.fontSize,
        fontVariantNumeric: "tabular-nums",
        color: schemeTokens.ramps.neutral.step1,
      },
      timeButtonStyle: {
        borderWidth: 0,
        backgroundColor: "transparent",
        padding: 0,
        cursor: "pointer",
        display: "inline-flex",
        alignItems: "center",
      },
      timeTextStyle: {
        fontFamily: monoFontFamily,
        fontSize: tokens.typography.xs.fontSize,
        fontVariantNumeric: "tabular-nums",
        color: schemeTokens.foregroundMuted,
        whiteSpace: "nowrap",
      },
    };
  }

  resolve(input: AudioPlayerStyleInput): AudioPlayerStyles {
    return AudioPlayerStyleResolver.resolve(input);
  }
}
