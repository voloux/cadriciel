import { BaseStyleResolver } from "@voloux/ui/core";
import { ColorSpaceController, TextScaleResolver } from "@voloux/ui/tokens";

import {
  ButtonRadiusResolver,
  FontWeightStyleResolver,
  SurfaceEffectsResolver,
} from "../../../shared/index.js";
import { videoPlayerDefaults } from "../constants/video_player_defaults.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { VideoPlayerStyleInput } from "../types/video_player_style_input.js";
import type { VideoPlayerStyles } from "../types/video_player_styles.js";

export class VideoPlayerStyleResolver extends BaseStyleResolver<
  VideoPlayerStyleInput,
  VideoPlayerStyles
> {
  static resolve(input: VideoPlayerStyleInput): VideoPlayerStyles {
    const { tokens, config, scheme, state, style } = input;
    const schemeTokens = tokens[scheme];
    const focusRingShadow = SurfaceEffectsResolver.resolveFocusRingShadow(
      config.interaction.focusRing,
      schemeTokens,
    );
    const onMediaText = tokens.dark.foreground;
    const mediaSurfaceBg =
      scheme === "dark" ? schemeTokens.canvas : schemeTokens.ramps.neutral.step12;
    const mediaControlBg = tokens.dark.scrim;
    // The controls sit on a dark shade in both schemes, where only the dark scheme's fill shows up.
    const brandFill = tokens.dark.ramps.brand.step9;
    const mediaShadeSource = tokens.dark.canvas;

    const oklch = ColorSpaceController.parseToOklch(onMediaText);
    const shade = ColorSpaceController.parseToOklch(mediaShadeSource);
    const buttonHoverBg = ColorSpaceController.formatWithAlpha(oklch, 0.16);
    const trackBg = ColorSpaceController.formatWithAlpha(oklch, 0.28);
    const timeText = ColorSpaceController.formatWithAlpha(oklch, 0.92);
    const controlsShade = ColorSpaceController.formatWithAlpha(shade, 0.78);
    const timelineShade = ColorSpaceController.formatWithAlpha(shade, 0.62);
    const thumbShadow = ColorSpaceController.formatWithAlpha(shade, 0.45);
    const captionText = VideoPlayerStyleResolver.#resolveCaptionText(input);

    const uiFontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
    const monoFontFamily = config.typography.fontFamily.mono.join(", ");

    const baseRootStyle: PrimitiveStyle = {
      position: "relative",
      display: "flex",
      flexDirection: "column",
      overflow: "hidden",
      color: onMediaText,
      width: "100%",
      boxSizing: "border-box",
    };
    // The player covers the whole screen, whatever size and frame it has on the page.
    const fullscreenRootStyle: PrimitiveStyle = {
      width: "100%",
      maxWidth: "none",
      height: "100%",
      maxHeight: "none",
      margin: 0,
      borderWidth: 0,
      borderRadius: 0,
      boxShadow: "none",
    };

    const iconBtnStyle: PrimitiveStyle = {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      minWidth: TextScaleResolver.resolveRoom(tokens, videoPlayerDefaults.buttonSize),
      height: TextScaleResolver.resolveRoom(tokens, videoPlayerDefaults.buttonSize),
      paddingInline: tokens.spacing["1.5"] ?? 6,
      borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
      borderWidth: 0,
      backgroundColor: "transparent",
      color: onMediaText,
      cursor: "pointer",
    };

    return {
      onMediaText,
      rootStyle: {
        ...baseRootStyle,
        ...style,
        ...(state.isFullscreen ? fullscreenRootStyle : undefined),
      },
      viewportStyle: {
        position: "relative",
        width: "100%",
        ...(state.isFullscreen ? { flex: 1, minHeight: 0 } : { aspectRatio: "16 / 9" }),
        backgroundColor: mediaSurfaceBg,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      },
      videoStyle: {
        width: "100%",
        height: "100%",
        objectFit: state.isFullscreen ? "contain" : "cover",
        display: "block",
      },
      gestureLayerStyle: {
        position: "absolute",
        inset: 0,
        cursor: "pointer",
        touchAction: "manipulation",
      },
      seekBadgeStyle: {
        position: "absolute",
        top: "50%",
        insetInlineStart: state.seekFlash === "back" ? "20%" : undefined,
        insetInlineEnd: state.seekFlash === "forward" ? "20%" : undefined,
        transform: "translateY(-50%)",
        display: "flex",
        paddingInline: tokens.spacing["3"] ?? 12,
        paddingBlock: tokens.spacing["2"] ?? 8,
        borderRadius: tokens.radii.full,
        backgroundColor: mediaControlBg,
        pointerEvents: "none",
      },
      seekBadgeTextStyle: {
        fontFamily: monoFontFamily,
        fontSize: tokens.typography.xs.fontSize,
        lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
        fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
        fontVariantNumeric: "tabular-nums",
        color: onMediaText,
      },
      speedBoostStyle: {
        position: "absolute",
        top: tokens.spacing["3"] ?? 12,
        left: "50%",
        transform: "translateX(-50%)",
        display: "flex",
        paddingInline: tokens.spacing["2.5"] ?? 10,
        paddingBlock: tokens.spacing["1.5"] ?? 6,
        borderRadius: tokens.radii.full,
        backgroundColor: mediaControlBg,
        pointerEvents: "none",
      },
      speedBoostTextStyle: {
        fontFamily: monoFontFamily,
        fontSize: tokens.typography.xs.fontSize,
        lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
        fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
        fontVariantNumeric: "tabular-nums",
        color: onMediaText,
      },
      titleOverlayStyle: {
        position: "absolute",
        top: tokens.spacing["3"] ?? 12,
        insetInlineStart: tokens.spacing["3"] ?? 12,
        display: "flex",
        maxWidth: "88%",
        boxSizing: "border-box",
        paddingInline: tokens.spacing["2.5"] ?? 10,
        paddingBlock: tokens.spacing["1"] ?? 4,
        borderRadius: tokens.radii.sm,
        backgroundColor: mediaControlBg,
        opacity: state.playing && !state.hudHovered ? 0.72 : 1,
        transition: state.reducedMotion
          ? undefined
          : "opacity var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
      },
      titleTextStyle: {
        fontFamily: uiFontFamily,
        fontSize: tokens.typography.sm.fontSize,
        lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
        fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
        color: onMediaText,
      },
      // Without a padding, since React Native would leave it out of the `100%` of the captions.
      controlsLayerStyle: { position: "absolute", insetInline: 0, bottom: 0 },
      captionsAnchorStyle: {
        position: "absolute",
        zIndex: 1,
        insetInline: 0,
        bottom: "100%",
        // The top of the bar is only its shade, which the captions may cover.
        marginBottom: -16,
        display: "flex",
        flexDirection: "row",
        justifyContent: "center",
        paddingInline: "6%",
        pointerEvents: "none",
      },
      captionsOverlayStyle: {
        display: "flex",
        minWidth: 0,
        flexShrink: 1,
        // About as many characters as a line of text should have at most.
        maxWidth: captionText.fontSize * 32,
        boxSizing: "border-box",
        paddingInline: tokens.spacing["3"] ?? 12,
        paddingBlock: tokens.spacing["1"] ?? 4,
        borderRadius: tokens.radii.sm,
        // Captions have to be readable on any picture, and most of all while it plays.
        backgroundColor: controlsShade,
      },
      captionsTextStyle: {
        fontFamily: uiFontFamily,
        fontSize: captionText.fontSize,
        lineHeight: `${String(captionText.lineHeight)}px`,
        textAlign: "center",
        textWrap: "balance",
        whiteSpace: "pre-line",
        overflowWrap: "anywhere",
        color: onMediaText,
      },
      controlsBarStyle: {
        display: "flex",
        flexDirection: "column",
        gap: tokens.spacing["1.5"] ?? 6,
        paddingTop: 28,
        paddingInline: tokens.spacing["3"] ?? 12,
        paddingBottom: tokens.spacing["2.5"] ?? 10,
        // Dark enough up to the timeline, so that all controls stand out on a bright picture.
        backgroundImage: `linear-gradient(to top, ${controlsShade}, ${timelineShade} 60%, transparent)`,
      },
      scrubSliderStyle: {
        position: "relative",
        width: "100%",
        height: 16,
        display: "flex",
        alignItems: "center",
        cursor: "pointer",
        touchAction: "none",
        borderRadius: tokens.radii.full,
        outline: "none",
        boxShadow: state.scrubFocused ? focusRingShadow : undefined,
      },
      scrubTrackStyle: {
        position: "relative",
        width: "100%",
        height: state.seekHovered ? 6 : 4,
        borderRadius: tokens.radii.full,
        backgroundColor: trackBg,
        overflow: "hidden",
        transition: state.reducedMotion
          ? undefined
          : "height var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
      },
      scrubFillStyle: {
        width: `${String(state.progressPercent)}%`,
        height: "100%",
        backgroundColor: brandFill,
        borderRadius: tokens.radii.full,
      },
      scrubThumbStyle: {
        position: "absolute",
        insetInlineStart: `${String(state.progressPercent)}%`,
        top: "50%",
        width: 12,
        height: 12,
        borderRadius: tokens.radii.full,
        backgroundColor: onMediaText,
        boxShadow: `0 1px 4px ${thumbShadow}`,
        transform: state.isRtl ? "translate(50%, -50%)" : "translate(-50%, -50%)",
        opacity: state.seekHovered || state.scrubFocused ? 1 : 0,
        pointerEvents: "none",
        transition: state.reducedMotion
          ? undefined
          : "opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
      },
      controlsRowStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: tokens.spacing["2"] ?? 8,
        flexWrap: "wrap",
      },
      controlGroupStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing["1"] ?? 4,
      },
      iconBtnStyle,
      playBtnStyle: {
        ...iconBtnStyle,
        transform:
          state.playPressed && !state.reducedMotion && config.interaction.press.scale !== 1
            ? `scale(${String(config.interaction.press.scale)})`
            : undefined,
        transition: state.reducedMotion
          ? undefined
          : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
      },
      playIconWrapStyle: {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        transform: state.playing ? undefined : "translateX(1px)",
        animation: state.reducedMotion
          ? undefined
          : "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
      },
      timeBtnStyle: {
        borderWidth: 0,
        backgroundColor: "transparent",
        padding: 0,
        marginInlineStart: tokens.spacing["1"] ?? 4,
        cursor: "pointer",
        display: "inline-flex",
        alignItems: "center",
      },
      timeTextStyle: {
        fontFamily: monoFontFamily,
        fontSize: tokens.typography.xs.fontSize,
        fontVariantNumeric: "tabular-nums",
        color: timeText,
      },
      volumeSliderStyle: {
        position: "relative",
        width: videoPlayerDefaults.volumeWidth,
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
        width: "100%",
        height: 6,
        borderRadius: tokens.radii.full,
        backgroundColor: trackBg,
        overflow: "hidden",
      },
      volumeFillStyle: {
        width: `${String(Math.round(state.effectiveVolume * 100))}%`,
        height: "100%",
        backgroundColor: brandFill,
        borderRadius: tokens.radii.full,
      },
      captionsBtnStyle: {
        ...iconBtnStyle,
        backgroundColor: state.captionsOn ? buttonHoverBg : "transparent",
      },
      captionsBtnTextStyle: {
        fontFamily: monoFontFamily,
        fontSize: tokens.typography.xs.fontSize,
        color: onMediaText,
        textDecoration: state.captionsOn ? "underline" : "none",
      },
      rateTextStyle: {
        fontFamily: monoFontFamily,
        fontSize: tokens.typography.xs.fontSize,
        fontVariantNumeric: "tabular-nums",
        color: onMediaText,
      },
    };
  }

  /** Captions grow with the picture, about as much as those that a browser draws. */
  static #resolveCaptionText(input: VideoPlayerStyleInput): {
    readonly fontSize: number;
    readonly lineHeight: number;
  } {
    const { layout, state, tokens } = input;
    const { md, xl, xs } = tokens.typography;
    if (layout.size !== "small") {
      return layout.size === "wide" ? xl : md;
    }
    // Large text would fill the picture of a phone with a single caption.
    const fontSize = Math.min(xs.fontSize, Math.max(12, Math.round(state.width * 0.04)));
    return { fontSize, lineHeight: Math.round((fontSize * xs.lineHeight) / xs.fontSize) };
  }

  resolve(input: VideoPlayerStyleInput): VideoPlayerStyles {
    return VideoPlayerStyleResolver.resolve(input);
  }
}
