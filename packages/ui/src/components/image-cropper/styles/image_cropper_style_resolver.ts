import { BaseStyleResolver } from "@voloux/ui/core";
import { ColorSpaceController, TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import {
  BorderStyleResolver,
  ButtonRadiusResolver,
  FontWeightStyleResolver,
  RatioFrameStyleResolver,
  SurfaceEffectsResolver,
  UiLabelStyleResolver,
} from "../../../shared/index.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { ImageCropCorner } from "../types/image_crop_corner.js";
import type { ImageCropperState } from "../types/image_cropper_state.js";
import type { ImageCropperStyleInput } from "../types/image_cropper_style_input.js";
import type { ImageCropperStyles } from "../types/image_cropper_styles.js";

export class ImageCropperStyleResolver extends BaseStyleResolver<
  ImageCropperStyleInput,
  ImageCropperStyles
> {
  static resolveControlButtonStyle(options: {
    readonly tokens: CompiledTokenSet;
    readonly scheme: "light" | "dark";
    readonly state: Readonly<ImageCropperState>;
    readonly focusRingShadow: string;
    readonly controlId: string;
    readonly disabled?: boolean | undefined;
  }): PrimitiveStyle {
    const { tokens, scheme, state, focusRingShadow, controlId, disabled } = options;
    const schemeTokens = tokens[scheme];
    return {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      minWidth: TextScaleResolver.resolveRoom(tokens, 32),
      height: TextScaleResolver.resolveRoom(tokens, 32),
      paddingInline: tokens.spacing["2"] ?? 8,
      borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
      ...BorderStyleResolver.resolve(
        tokens,
        schemeTokens,
        state.hoveredControl === controlId && disabled !== true
          ? schemeTokens.borderStrong
          : schemeTokens.borderSubtle,
      ),
      backgroundColor:
        state.hoveredControl === controlId && disabled !== true
          ? TonalFillResolver.resolve(schemeTokens)
          : schemeTokens.canvas,
      color: schemeTokens.foreground,
      opacity: disabled === true ? tokens.config.interaction.disabledOpacity : 1,
      cursor: disabled === true ? "not-allowed" : "pointer",
      outline: "none",
      boxShadow: state.focusedControl === controlId ? focusRingShadow : undefined,
      transition: state.reducedMotion
        ? undefined
        : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
    };
  }

  static resolveCornerHandleStyle(options: {
    readonly tokens: CompiledTokenSet;
    readonly corner: ImageCropCorner;
    readonly cursor: "nwse-resize" | "nesw-resize";
    readonly cornerHitSize: number;
    readonly resizingEnabled: boolean;
    readonly focused: boolean;
    readonly focusRingShadow: string;
  }): PrimitiveStyle {
    const { tokens, corner, cursor, cornerHitSize, resizingEnabled, focused, focusRingShadow } =
      options;
    const isTop = corner === "nw" || corner === "ne";
    const isLeft = corner === "nw" || corner === "sw";
    return {
      position: "absolute",
      top: isTop ? -4 : undefined,
      bottom: isTop ? undefined : -4,
      left: isLeft ? -4 : undefined,
      right: isLeft ? undefined : -4,
      width: cornerHitSize,
      height: cornerHitSize,
      pointerEvents: resizingEnabled ? "auto" : "none",
      cursor: resizingEnabled ? cursor : "default",
      touchAction: "none",
      borderRadius: tokens.radii.sm,
      outline: "none",
      boxShadow: focused ? focusRingShadow : undefined,
    };
  }

  static resolveCornerBracketStyle(options: {
    readonly tokens: CompiledTokenSet;
    readonly corner: ImageCropCorner;
    readonly handleBracketColor: string;
  }): PrimitiveStyle {
    const { tokens, corner, handleBracketColor } = options;
    const isTop = corner === "nw" || corner === "ne";
    const isLeft = corner === "nw" || corner === "sw";
    return {
      position: "absolute",
      top: isTop ? 3 : undefined,
      bottom: isTop ? undefined : 3,
      left: isLeft ? 3 : undefined,
      right: isLeft ? undefined : 3,
      width: 14,
      height: 14,
      borderStyle: "solid",
      borderColor: handleBracketColor,
      borderTopWidth: isTop ? 2 : 0,
      borderBottomWidth: isTop ? 0 : 2,
      borderLeftWidth: isLeft ? 2 : 0,
      borderRightWidth: isLeft ? 0 : 2,
      borderTopLeftRadius: corner === "nw" ? tokens.radii.sm : undefined,
      borderTopRightRadius: corner === "ne" ? tokens.radii.sm : undefined,
      borderBottomLeftRadius: corner === "sw" ? tokens.radii.sm : undefined,
      borderBottomRightRadius: corner === "se" ? tokens.radii.sm : undefined,
    };
  }

  /** The whole picture around the middle of the stage, as large as it has to be to cover it. */
  static #resolveImageStyle(state: Readonly<ImageCropperState>): PrimitiveStyle {
    const base: PrimitiveStyle = { display: "block", pointerEvents: "none" };
    const wide =
      state.pictureRatio === null
        ? 1
        : (state.pictureRatio * state.stageHeight) / Math.max(1, state.stageWidth);
    const width = Math.max(1, wide);
    const height = Math.max(1, 1 / wide);
    return {
      ...base,
      // In the flow, so that a container that hugs the cropper gets as wide as the picture.
      position: "relative",
      // A picture that is wider than the stage starts at its right edge from right to left.
      insetInlineStart: `${String((1 - width) * 50)}%`,
      top: `${String((1 - height) * 50)}%`,
      width: `${String(width * 100)}%`,
      height: `${String(height * 100)}%`,
      maxWidth: "none",
      maxHeight: "none",
    };
  }

  static resolve(input: ImageCropperStyleInput): ImageCropperStyles {
    const { tokens, config, scheme, state, isDragging, isActiveManipulation, style } = input;
    const schemeTokens = tokens[scheme];
    const focusRingShadow = SurfaceEffectsResolver.resolveFocusRingShadow(
      config.interaction.focusRing,
      schemeTokens,
    );
    const handleBracketColor = tokens.dark.foreground;
    const gridStroke = ColorSpaceController.formatWithAlpha(
      ColorSpaceController.parseToOklch(schemeTokens.ramps.neutral.step1),
      0.72,
    );
    const monoFontFamily = config.typography.fontFamily.mono.join(", ");
    const uiFontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

    const baseRootStyle: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["3"] ?? 12,
      width: "100%",
      boxSizing: "border-box",
    };

    return {
      foregroundColor: schemeTokens.foreground,
      handleBracketColor,
      focusRingShadow,
      rootStyle: style !== undefined ? { ...baseRootStyle, ...style } : baseRootStyle,
      stageFrameStyle: {
        position: "relative",
        width: "100%",
        ...RatioFrameStyleResolver.FRAME,
        aspectRatio: String(state.safeAspectRatio),
        minHeight: 160,
        overflow: "hidden",
        zIndex: 0,
      },
      measuredStyle: RatioFrameStyleResolver.CONTENT,
      viewportStyle: {
        position: "relative",
        width: "100%",
        height: "100%",
        cursor: isActiveManipulation ? "grabbing" : "grab",
        userSelect: "none",
        touchAction: "none",
        outline: "none",
      },
      transformStyle: {
        position: "relative",
        width: "100%",
        height: "100%",
        transform: `translate(${String(state.offsetX)}px, ${String(state.offsetY)}px) scale(${String(state.activeZoom)}) rotate(${String(state.totalAngle)}deg)`,
        transformOrigin: "center center",
        transition:
          !isDragging && !state.reducedMotion
            ? "transform var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
            : undefined,
      },
      imageStyle: ImageCropperStyleResolver.#resolveImageStyle(state),
      scrimColor: schemeTokens.scrim,
      maskStyle: {
        top: state.cropInsets.top,
        right: state.cropInsets.right,
        bottom: state.cropInsets.bottom,
        left: state.cropInsets.left,
        pointerEvents: "none",
        borderRadius: state.circularMask ? tokens.radii.full : tokens.radii.md,
        borderWidth: 1,
        borderStyle: "solid",
        borderColor: schemeTokens.borderStrong,
        boxSizing: "border-box",
      },
      dimensionHudStyle: {
        position: "absolute",
        top: 8,
        left: "50%",
        transform: "translateX(-50%)",
        paddingInline: tokens.spacing["2"] ?? 8,
        paddingBlock: 3,
        borderRadius: tokens.radii.sm,
        backgroundColor: tokens.dark.scrim,
        pointerEvents: "none",
        zIndex: 5,
      },
      dimensionHudTextStyle: {
        fontFamily: monoFontFamily,
        fontSize: tokens.typography.xs.fontSize,
        fontVariantNumeric: "tabular-nums",
        color: handleBracketColor,
      },
      gridOverlayStyle: {
        position: "absolute",
        top: state.cropInsets.top,
        right: state.cropInsets.right,
        bottom: state.cropInsets.bottom,
        left: state.cropInsets.left,
        pointerEvents: "none",
        animation: state.reducedMotion
          ? undefined
          : "vx-fade-in var(--vx-motion-duration-fast) var(--vx-motion-ease-enter)",
        transition: state.reducedMotion
          ? undefined
          : "opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
      },
      gridCanvasStyle: { width: "100%", height: "100%", display: "block" },
      focusRingStyle: {
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        borderRadius: tokens.radii.md,
        boxShadow: SurfaceEffectsResolver.resolveInsetFocusRingShadow(
          config.interaction.focusRing,
          schemeTokens,
        ),
        zIndex: 6,
      },
      toolbarStyle: {
        display: "flex",
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: tokens.spacing["2"] ?? 8,
        padding: tokens.spacing["2"] ?? 8,
      },
      toolbarGroupStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing["1.5"] ?? 6,
      },
      zoomValueStyle: {
        fontFamily: monoFontFamily,
        fontSize: tokens.typography.xs.fontSize,
        fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
        fontVariantNumeric: "tabular-nums",
        color: schemeTokens.foreground,
        minWidth: TextScaleResolver.resolveRoom(tokens, 40),
        textAlign: "center",
      },
      monoBtnTextStyle: {
        fontFamily: monoFontFamily,
        fontSize: tokens.typography.xs.fontSize,
        fontVariantNumeric: "tabular-nums",
        color: schemeTokens.foreground,
      },
      resetTextStyle: {
        fontFamily: uiFontFamily,
        fontSize: tokens.typography.xs.fontSize,
        color: schemeTokens.foregroundMuted,
        ...UiLabelStyleResolver.resolveButton(config),
      },
      ruleOfThirdsPaths: [
        { d: "M 33.33 0 L 33.33 100", stroke: gridStroke, strokeWidth: 0.75 },
        { d: "M 66.67 0 L 66.67 100", stroke: gridStroke, strokeWidth: 0.75 },
        { d: "M 0 33.33 L 100 33.33", stroke: gridStroke, strokeWidth: 0.75 },
        { d: "M 0 66.67 L 100 66.67", stroke: gridStroke, strokeWidth: 0.75 },
      ],
    };
  }

  resolve(input: ImageCropperStyleInput): ImageCropperStyles {
    return ImageCropperStyleResolver.resolve(input);
  }
}
