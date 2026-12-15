import { isValidColorInput } from "@voloux/ui/config";

import type { VolouxConfig } from "@voloux/ui/config";

import type { FlatConfigControls } from "../types/flat-config-controls.js";

function splitFonts(value: string, fallback: readonly string[]): readonly string[] {
  const parsed = value
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
  return parsed.length > 0 ? parsed : fallback;
}

function optionalColor(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed.length > 0 && isValidColorInput(trimmed) ? trimmed : undefined;
}

function parseCubicBezier(
  value: string,
  fallback: readonly [number, number, number, number],
): readonly [number, number, number, number] {
  const parts = value
    .split(",")
    .map((entry) => Number(entry.trim()))
    .filter((entry) => Number.isFinite(entry));
  if (parts.length !== 4) {
    return fallback;
  }
  const [x1, y1, x2, y2] = parts;
  if (
    x1 === undefined ||
    y1 === undefined ||
    x2 === undefined ||
    y2 === undefined ||
    x1 < 0 ||
    x1 > 1 ||
    x2 < 0 ||
    x2 > 1
  ) {
    return fallback;
  }
  return [x1, y1, x2, y2];
}

export function flatControlsToVolouxConfig(controls: FlatConfigControls): VolouxConfig {
  const brand = isValidColorInput(controls.brandColor) ? controls.brandColor : "#2563EB";
  const neutral = isValidColorInput(controls.neutralColor) ? controls.neutralColor : "#64748B";

  return {
    $schema: "https://voloux.dev/schemas/config-v1.json",
    version: "1.0",
    preset: controls.preset,
    palette: { brand, neutral },
    typography: {
      fontFamily: {
        sans: splitFonts(controls.sansFontFamily, ["Inter", "system-ui", "sans-serif"]),
      },
      baseSize: Math.max(10, Math.min(32, controls.baseSize)),
    },
    geometry: {
      spacingUnit: Math.max(2, Math.min(16, controls.spacingUnit)),
      radiusBase: Math.max(0, Math.min(9999, controls.radiusBase)),
    },
    color: {
      scheme: controls.colorScheme,
      contrast: controls.contrastMode,
      darkModel: controls.darkModel,
      chromaScale: Math.max(0, Math.min(1.5, controls.chromaScale)),
      semantic: {
        secondary: optionalColor(controls.secondaryColor),
        accent: optionalColor(controls.accentColor),
        success: optionalColor(controls.successColor),
        warning: optionalColor(controls.warningColor),
        danger: optionalColor(controls.dangerColor),
        info: optionalColor(controls.infoColor),
      },
      canvas: {
        light: optionalColor(controls.canvasLight),
        dark: optionalColor(controls.canvasDark),
      },
      foregroundMuted: {
        light: optionalColor(controls.foregroundMutedLight),
        dark: optionalColor(controls.foregroundMutedDark),
      },
      preserveBrandSeed: controls.preserveBrandSeed,
    },
    surface: {
      material: controls.material,
      translucency: {
        opacity: Math.max(0, Math.min(1, controls.translucencyOpacity)),
        blur: Math.max(0, Math.min(80, controls.translucencyBlur)),
        saturation: controls.translucencySaturation,
        tintStrength: controls.translucencyTintStrength,
      },
      refraction: {
        index: controls.refractionIndex,
        specularIntensity: controls.specularIntensity,
        fresnelEdge: controls.fresnelEdge,
        chromaticAberration: controls.chromaticAberration,
        lightAngle:
          controls.lightAngleMode === "fixed" ? controls.lightAngleDeg : controls.lightAngleMode,
      },
      border: {
        width: controls.borderWidth,
        style: controls.borderStyle,
        opacity: controls.borderOpacity,
        colorMode: controls.borderColorMode,
      },
      elevation: {
        model: controls.elevationModel,
        intensity: controls.elevationIntensity,
        offsetScale: controls.elevationOffsetScale,
        shadowTint: controls.elevationShadowTint,
      },
      texture: {
        noiseOpacity: Math.max(0, Math.min(0.15, controls.noiseOpacity)),
        grainScale: controls.grainScale,
      },
    },
    typographyScale: {
      fontFamily: {
        display: splitFonts(controls.displayFontFamily, ["Inter", "sans-serif"]),
        serif: splitFonts(controls.serifFontFamily, ["Georgia", "serif"]),
        mono: splitFonts(controls.monoFontFamily, ["ui-monospace", "monospace"]),
      },
      scaleRatio: controls.scaleRatio,
      weights: {
        regular: controls.weightRegular,
        medium: controls.weightMedium,
        semibold: controls.weightSemibold,
        bold: controls.weightBold,
      },
      lineHeightScale: controls.lineHeightScale,
      letterSpacingOffset: controls.letterSpacingOffset,
      headingTransform: controls.headingTransform,
      uiTransform: controls.uiTransform,
      tabularNumerals: controls.tabularNumerals,
      opticalSizing: controls.opticalSizing,
      maxFontScale: controls.maxFontScale,
    },
    geometryScale: {
      density: controls.density,
      concentricRadius: controls.concentricRadius,
      touchTargetMin: controls.touchTargetMin,
      controlHeightRatio: controls.controlHeightRatio,
      borderRadiusCap: controls.borderRadiusCap,
      radiusMultiplier: Math.max(0, Math.min(3, controls.radiusMultiplier)),
    },
    motion: {
      profile: controls.motionProfile,
      durationScale: controls.durationScale,
      springs: {
        micro: {
          stiffness: controls.springMicroStiffness,
          damping: controls.springMicroDamping,
          mass: controls.springMicroMass,
        },
        standard: {
          stiffness: controls.springStandardStiffness,
          damping: controls.springStandardDamping,
          mass: controls.springStandardMass,
        },
        expressive: {
          stiffness: controls.springExpressiveStiffness,
          damping: controls.springExpressiveDamping,
          mass: controls.springExpressiveMass,
        },
      },
      easing: {
        enter: parseCubicBezier(controls.easingEnter, [0.16, 1, 0.3, 1]),
        exit: parseCubicBezier(controls.easingExit, [0.4, 0, 1, 1]),
        standard: parseCubicBezier(controls.easingStandard, [0.2, 0, 0, 1]),
      },
      reducedMotion: controls.reducedMotion,
      layoutTransitions: controls.layoutTransitions,
    },
    interaction: {
      press: {
        scale: controls.pressScale,
        opacity: controls.pressOpacity,
        effect: controls.pressEffect,
      },
      hover: {
        lift: controls.hoverLift,
        glow: controls.hoverGlow,
        magnetism: controls.hoverMagnetism,
      },
      focusRing: {
        width: controls.focusRingWidth,
        offset: controls.focusRingOffset,
        style: controls.focusRingStyle,
        visibility: controls.focusRingVisibility,
      },
      haptics: { enabled: controls.hapticsEnabled, intensity: controls.hapticsIntensity },
      audio: { enabled: controls.audioEnabled, profile: controls.audioProfile },
      gestures: {
        enabled: controls.gesturesEnabled,
        swipeThresholdPx: controls.gesturesSwipeThresholdPx,
        swipeVelocityPxPerSec: controls.gesturesSwipeVelocityPxPerSec,
        longPressDelayMs: controls.gesturesLongPressDelayMs,
        doubleTapWindowMs: controls.gesturesDoubleTapWindowMs,
        pinchZoom: controls.gesturesPinchZoom,
        rubberBand: controls.gesturesRubberBand,
        pullToRefresh: controls.gesturesPullToRefresh,
      },
      dragAndDrop: {
        enabled: controls.dragAndDropEnabled,
        activationDistancePx: controls.dragAndDropActivationDistancePx,
        touchLongPressToDrag: controls.dragAndDropTouchLongPressToDrag,
        dropPreviewStyle: controls.dragAndDropDropPreviewStyle,
        autoScrollEdgePx: controls.dragAndDropAutoScrollEdgePx,
      },
      resizing: {
        enabled: controls.resizingEnabled,
        handleHitWidthPx: controls.resizingHandleHitWidthPx,
        snapToGridPx: controls.resizingSnapToGridPx,
        doubleClickReset: controls.resizingDoubleClickReset,
        showDimensionHud: controls.resizingShowDimensionHud,
      },
      scrubbing: {
        enabled: controls.scrubbingEnabled,
        sensitivity: controls.scrubbingSensitivity,
        fineMultiplier: controls.scrubbingFineMultiplier,
        coarseMultiplier: controls.scrubbingCoarseMultiplier,
        holdRepeatDelayMs: controls.scrubbingHoldRepeatDelayMs,
        holdRepeatIntervalMs: controls.scrubbingHoldRepeatIntervalMs,
      },
    },
    layout: {
      breakpoints: {
        sm: controls.breakpointSm,
        md: controls.breakpointMd,
        lg: controls.breakpointLg,
        xl: controls.breakpointXl,
        xxl: controls.breakpointXxl,
      },
      direction: controls.direction,
      safeArea: controls.safeArea,
      zIndex: {
        sticky: controls.zIndexSticky,
        dropdown: controls.zIndexDropdown,
        overlay: controls.zIndexOverlay,
        modal: controls.zIndexModal,
        popover: controls.zIndexPopover,
        toast: controls.zIndexToast,
        tooltip: controls.zIndexTooltip,
      },
      scrollbar: controls.scrollbar,
      adaptivePresentation: controls.adaptivePresentation,
    },
    icons: {
      strokeWidth: controls.iconStrokeWidth,
      lineCap: controls.iconLineCap,
      opticalWeightMatch: controls.iconOpticalWeightMatch,
      defaultSize: controls.iconDefaultSize,
    },
    defaults: {
      button: {
        emphasis: controls.defaultButtonEmphasis,
        shape: controls.defaultButtonShape,
        fontWeight: controls.defaultButtonFontWeight,
        textTransform: controls.defaultButtonTextTransform,
      },
      input: {
        emphasis: controls.defaultInputEmphasis,
        shape: controls.defaultInputShape,
        borderless: controls.defaultInputBorderless,
      },
      card: { emphasis: controls.defaultCardEmphasis, radius: controls.defaultCardRadius },
      badge: {
        emphasis: controls.defaultBadgeEmphasis,
        shape: controls.defaultBadgeShape,
        textTransform: controls.defaultBadgeTextTransform,
      },
      tabs: { variant: controls.defaultTabsVariant },
      avatar: { shape: controls.defaultAvatarShape },
      sheet: { backdropBlur: controls.defaultSheetBackdropBlur },
      toast: { position: controls.defaultToastPosition },
      switch: { shape: controls.defaultSwitchShape },
      date: { firstDayOfWeek: controls.defaultFirstDayOfWeek },
    },
  };
}
