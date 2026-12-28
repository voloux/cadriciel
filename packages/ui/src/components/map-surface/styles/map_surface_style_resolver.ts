import { BaseStyleResolver } from "@voloux/ui/core";
import { TextScaleResolver } from "@voloux/ui/tokens";

import {
  ButtonRadiusResolver,
  FirstLineStyleResolver,
  FittedWidthStyleResolver,
  FontWeightStyleResolver,
  MicroTextStyleResolver,
  SurfaceEffectsResolver,
} from "../../../shared/index.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { MapSurfaceState } from "../types/map_surface_state.js";
import type { MapSurfaceStyleInput } from "../types/map_surface_style_input.js";
import type { MapSurfaceStyles } from "../types/map_surface_styles.js";
import type { MapVectorPath } from "../types/map_vector_path.js";

export class MapSurfaceStyleResolver extends BaseStyleResolver<
  MapSurfaceStyleInput,
  MapSurfaceStyles
> {
  static resolveMarkerStyles(options: {
    readonly tokens: CompiledTokenSet;
    readonly config: ResolvedVolouxConfig;
    readonly scheme: "light" | "dark";
    readonly state: Readonly<MapSurfaceState>;
    readonly xPercent: number;
    readonly yPercent: number;
    readonly isSelected: boolean;
    readonly isHovered: boolean;
    readonly isCluster: boolean;
  }): { readonly buttonStyle: PrimitiveStyle; readonly textStyle: PrimitiveStyle } {
    const { tokens, config, scheme, state, xPercent, yPercent, isSelected, isHovered, isCluster } =
      options;
    const schemeTokens = tokens[scheme];
    const pinBg = isSelected ? schemeTokens.ramps.secondary.step9 : schemeTokens.ramps.brand.step9;
    const pinFg = isSelected
      ? schemeTokens.ramps.secondary.onSolid
      : schemeTokens.ramps.brand.onSolid;
    let pinZIndex = 2;
    if (isSelected) {
      pinZIndex = 4;
    } else if (isHovered) {
      pinZIndex = 3;
    }

    const isRaised = isHovered || isSelected;
    // A pin is a square with one sharp corner, turned so the corner points straight down. Its tip
    // lies 17px below the center of the square and marks the location; a cluster is centered on it.
    const shapeStyle: PrimitiveStyle = isCluster
      ? {
          transform: `translate(-50%, -50%) scale(${isRaised ? "1.06" : "1"})`,
          minWidth: TextScaleResolver.resolveRoom(tokens, 30),
          height: TextScaleResolver.resolveRoom(tokens, 30),
          paddingInline: tokens.spacing["2"] ?? 8,
          borderRadius: tokens.radii.full,
          boxShadow: "0 3px 8px rgba(0, 0, 0, 0.28)",
        }
      : {
          transform: isRaised
            ? "translate(-50%, -50%) translateY(-20px) rotate(-45deg) scale(1.06)"
            : "translate(-50%, -50%) translateY(-17px) rotate(-45deg)",
          width: TextScaleResolver.resolveRoom(tokens, 26),
          height: TextScaleResolver.resolveRoom(tokens, 26),
          paddingInline: 0,
          borderRadius: "50% 50% 50% 4px",
          boxShadow: "-2px 2px 8px rgba(0, 0, 0, 0.28)",
        };

    return {
      buttonStyle: {
        ...shapeStyle,
        position: "absolute",
        left: `${String(xPercent)}%`,
        top: `${String(yPercent)}%`,
        boxSizing: "border-box",
        borderWidth: 2,
        borderStyle: "solid",
        borderColor: schemeTokens.canvas,
        backgroundColor: pinBg,
        color: pinFg,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        zIndex: pinZIndex,
        transition: state.reducedMotion
          ? undefined
          : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
      },
      textStyle: {
        fontFamily: config.typography.fontFamily.mono.join(", "),
        fontSize: tokens.typography.xs.fontSize,
        fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
        fontVariantNumeric: "tabular-nums",
        color: pinFg,
        lineHeight: 1,
        display: "inline-block",
        transform: isCluster ? undefined : "rotate(45deg)",
      },
    };
  }

  static buildMapGridPaths(options: {
    readonly tokens: CompiledTokenSet;
    readonly scheme: "light" | "dark";
    readonly width: number;
    readonly height: number;
  }): readonly MapVectorPath[] {
    const { tokens, scheme, width, height } = options;
    const schemeTokens = tokens[scheme];
    const landColor = schemeTokens.ramps.neutral.step2;
    const blockColor = schemeTokens.ramps.neutral.step3;
    const parkColor = schemeTokens.ramps.success.step3;
    const waterColor = schemeTokens.ramps.info.step3;
    const streetColor = schemeTokens.borderSubtle;
    const arterialColor = schemeTokens.ramps.neutral.step5;
    const highwayColor = schemeTokens.ramps.neutral.step6;

    const spanW = width * 3;
    const spanH = height * 3;
    const list: MapVectorPath[] = [
      {
        d: `M 0 0 L ${String(spanW)} 0 L ${String(spanW)} ${String(spanH)} L 0 ${String(spanH)} Z`,
        fill: landColor,
      },
      {
        d: `M 0 ${String(Math.round(spanH * 0.68))} Q ${String(Math.round(spanW * 0.28))} ${String(Math.round(spanH * 0.58))} ${String(Math.round(spanW * 0.56))} ${String(Math.round(spanH * 0.7))} T ${String(spanW)} ${String(Math.round(spanH * 0.64))} L ${String(spanW)} ${String(spanH)} L 0 ${String(spanH)} Z`,
        fill: waterColor,
        opacity: 0.8,
      },
      {
        d: `M ${String(Math.round(spanW * 0.14))} ${String(Math.round(spanH * 0.22))} L ${String(Math.round(spanW * 0.28))} ${String(Math.round(spanH * 0.2))} L ${String(Math.round(spanW * 0.3))} ${String(Math.round(spanH * 0.34))} L ${String(Math.round(spanW * 0.16))} ${String(Math.round(spanH * 0.36))} Z`,
        fill: parkColor,
        opacity: 0.72,
      },
      {
        d: `M ${String(Math.round(spanW * 0.58))} ${String(Math.round(spanH * 0.32))} L ${String(Math.round(spanW * 0.72))} ${String(Math.round(spanH * 0.3))} L ${String(Math.round(spanW * 0.74))} ${String(Math.round(spanH * 0.44))} L ${String(Math.round(spanW * 0.6))} ${String(Math.round(spanH * 0.46))} Z`,
        fill: parkColor,
        opacity: 0.72,
      },
    ];

    const blockStepX = 96;
    const blockStepY = 72;
    for (let x = 24; x < spanW; x += blockStepX) {
      for (let y = 20; y < Math.round(spanH * 0.62); y += blockStepY) {
        list.push({
          d: `M ${String(x)} ${String(y)} L ${String(x + 56)} ${String(y)} L ${String(x + 56)} ${String(y + 38)} L ${String(x)} ${String(y + 38)} Z`,
          fill: blockColor,
          opacity: 0.55,
        });
      }
    }

    const step = 48;
    for (let x = step; x < spanW; x += step) {
      list.push({
        d: `M ${String(x)} 0 L ${String(x)} ${String(spanH)}`,
        stroke: streetColor,
        strokeWidth: 0.75,
        opacity: 0.55,
      });
    }
    for (let y = step; y < spanH; y += step) {
      list.push({
        d: `M 0 ${String(y)} L ${String(spanW)} ${String(y)}`,
        stroke: streetColor,
        strokeWidth: 0.75,
        opacity: 0.55,
      });
    }

    list.push(
      {
        d: `M 0 ${String(Math.round(spanH * 0.42))} Q ${String(Math.round(spanW * 0.5))} ${String(Math.round(spanH * 0.32))} ${String(spanW)} ${String(Math.round(spanH * 0.48))}`,
        stroke: highwayColor,
        strokeWidth: 2.5,
        opacity: 0.85,
      },
      {
        d: `M ${String(Math.round(spanW * 0.38))} 0 Q ${String(Math.round(spanW * 0.48))} ${String(Math.round(spanH * 0.5))} ${String(Math.round(spanW * 0.42))} ${String(spanH)}`,
        stroke: arterialColor,
        strokeWidth: 1.75,
        opacity: 0.8,
      },
      {
        d: `M ${String(Math.round(spanW * 0.64))} 0 Q ${String(Math.round(spanW * 0.58))} ${String(Math.round(spanH * 0.48))} ${String(Math.round(spanW * 0.68))} ${String(spanH)}`,
        stroke: arterialColor,
        strokeWidth: 1.5,
        opacity: 0.7,
      },
    );

    return list;
  }

  static resolve(input: MapSurfaceStyleInput): MapSurfaceStyles {
    const { tokens, config, scheme, state, explicitWidth, isPanning, style } = input;
    const schemeTokens = tokens[scheme];
    const uiFontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
    const monoFontFamily = config.typography.fontFamily.mono.join(", ");

    const baseRootStyle: PrimitiveStyle = {
      position: "relative",
      ...FittedWidthStyleResolver.resolveGiven(explicitWidth ?? "100%"),
      height: state.height,
      overflow: "hidden",
      boxSizing: "border-box",
      zIndex: 0,
    };

    const detailCloseSize = TextScaleResolver.resolveRoom(tokens, 24);
    const baseControlBtnStyle: PrimitiveStyle = {
      width: TextScaleResolver.resolveRoom(tokens, 28),
      height: TextScaleResolver.resolveRoom(tokens, 28),
      borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
      borderWidth: 0,
      backgroundColor: "transparent",
      color: schemeTokens.foreground,
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      cursor: "pointer",
    };

    return {
      foregroundColor: schemeTokens.foreground,
      mutedColor: schemeTokens.foregroundMuted,
      rootStyle: style !== undefined ? { ...baseRootStyle, ...style } : baseRootStyle,
      measuredStyle: { width: "100%", height: "100%" },
      viewportStyle: {
        position: "relative",
        width: "100%",
        height: "100%",
        cursor: isPanning ? "grabbing" : "grab",
        touchAction: "none",
        userSelect: "none",
        outline: "none",
      },
      gestureStyle: { position: "absolute", inset: 0, touchAction: "none" },
      backdropStyle: {
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        transform: state.backdropTransform,
        transformOrigin: "center center",
        transition:
          !isPanning && !state.reducedMotion
            ? "transform var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
            : undefined,
      },
      canvasStyle: {
        position: "absolute",
        left: "-100%",
        top: "-100%",
        width: "300%",
        height: "300%",
        display: "block",
      },
      controlsContainerStyle: {
        position: "absolute",
        top: tokens.spacing["3"] ?? 12,
        insetInlineEnd: tokens.spacing["3"] ?? 12,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: tokens.spacing["1"] ?? 4,
        padding: tokens.spacing["1.5"] ?? 6,
        zIndex: 4,
      },
      zoomInStyle: {
        ...baseControlBtnStyle,
        cursor: state.activeZoom >= state.maxZoom ? "not-allowed" : "pointer",
        opacity: state.activeZoom >= state.maxZoom ? config.interaction.disabledOpacity : 1,
      },
      zoomOutStyle: {
        ...baseControlBtnStyle,
        cursor: state.activeZoom <= state.minZoom ? "not-allowed" : "pointer",
        opacity: state.activeZoom <= state.minZoom ? config.interaction.disabledOpacity : 1,
      },
      recenterStyle: baseControlBtnStyle,
      zoomLevelStyle: {
        fontFamily: monoFontFamily,
        fontSize: MicroTextStyleResolver.resolveFontSize(tokens),
        fontVariantNumeric: "tabular-nums",
        color: schemeTokens.foregroundMuted,
      },
      detailCardStyle: {
        position: "absolute",
        insetInlineStart: tokens.spacing["3"] ?? 12,
        insetInlineEnd: tokens.spacing["3"] ?? 12,
        bottom: tokens.spacing["3"] ?? 12,
        padding: tokens.spacing["3"] ?? 12,
        display: "flex",
        flexDirection: "row",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: tokens.spacing["2"] ?? 8,
        zIndex: 5,
      },
      detailColumnStyle: {
        display: "flex",
        flexDirection: "column",
        gap: tokens.spacing["0.5"] ?? 2,
      },
      detailTitleStyle: {
        fontFamily: uiFontFamily,
        fontSize: tokens.typography.sm.fontSize,
        lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
        fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
        color: schemeTokens.foreground,
      },
      detailDescriptionStyle: {
        fontFamily: uiFontFamily,
        fontSize: tokens.typography.xs.fontSize,
        color: schemeTokens.foregroundMuted,
      },
      detailCoordsStyle: {
        fontFamily: monoFontFamily,
        fontSize: tokens.typography.xs.fontSize,
        fontVariantNumeric: "tabular-nums",
        color: schemeTokens.foregroundMuted,
      },
      detailCloseStyle: {
        width: detailCloseSize,
        height: detailCloseSize,
        flexShrink: 0,
        ...FirstLineStyleResolver.resolveInFrame(tokens.typography.sm.lineHeight, detailCloseSize),
        borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
        borderWidth: 0,
        backgroundColor: "transparent",
        color: schemeTokens.foregroundMuted,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
      },
      focusRingStyle: {
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        borderRadius: tokens.radii.lg,
        boxShadow: SurfaceEffectsResolver.resolveInsetFocusRingShadow(
          config.interaction.focusRing,
          schemeTokens,
        ),
        zIndex: 6,
      },
      mapGridPaths: MapSurfaceStyleResolver.buildMapGridPaths({
        tokens,
        scheme,
        width: state.width,
        height: state.height,
      }),
    };
  }

  resolve(input: MapSurfaceStyleInput): MapSurfaceStyles {
    return MapSurfaceStyleResolver.resolve(input);
  }
}
