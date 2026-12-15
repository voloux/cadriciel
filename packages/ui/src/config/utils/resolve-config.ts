import { defaultBreakpoints } from "../constants/default-breakpoints.js";
import { defaultMotionProfiles } from "../constants/default-motion-profiles.js";
import { defaultZIndex } from "../constants/default-z-index.js";
import { presetDefinitions } from "../constants/preset-definitions.js";

import type { PartialVolouxConfig } from "../types/partial-voloux-config.js";
import type { ResolvedVolouxConfig } from "../types/resolved-voloux-config.js";
import type { VolouxConfig } from "../types/voloux-config.js";

function isPlainObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function deepMerge<T extends object>(base: T | undefined, override: T | undefined): Partial<T> {
  const result: Partial<T> = {};
  if (base !== undefined) {
    const baseEntries: ReadonlyArray<readonly [string, unknown]> = Object.entries(base);
    for (const [key, value] of baseEntries) {
      if (value !== undefined) {
        Object.assign(result, { [key]: value });
      }
    }
  }
  if (override !== undefined) {
    const record: Readonly<Record<string, unknown>> = result;
    const overrideEntries: ReadonlyArray<readonly [string, unknown]> = Object.entries(override);
    for (const [key, value] of overrideEntries) {
      if (value === undefined) {
        continue;
      }
      const existing = record[key];
      if (isPlainObject(existing) && isPlainObject(value)) {
        Object.assign(result, { [key]: deepMerge(existing, value) });
      } else {
        Object.assign(result, { [key]: value });
      }
    }
  }
  return result;
}

export function resolveConfig(
  config: VolouxConfig,
  override?: PartialVolouxConfig,
): ResolvedVolouxConfig {
  const presetName = override?.preset ?? config.preset;
  const preset = presetDefinitions[presetName];

  const colorAxis = deepMerge(config.color, override?.color);
  const surfaceAxis = deepMerge(config.surface, override?.surface);
  const typographyScale = deepMerge(config.typographyScale, override?.typographyScale);
  const geometryScale = deepMerge(config.geometryScale, override?.geometryScale);
  const motionAxis = deepMerge(config.motion, override?.motion);
  const interactionAxis = deepMerge(config.interaction, override?.interaction);
  const layoutAxis = deepMerge(config.layout, override?.layout);
  const iconsAxis = deepMerge(config.icons, override?.icons);
  const defaultsAxis = deepMerge(config.defaults, override?.defaults);

  const presetType = preset.typography;
  const sansFonts = override?.typography?.fontFamily?.sans ?? config.typography.fontFamily.sans;
  const resolvedSans =
    sansFonts.length > 0
      ? sansFonts
      : (presetType?.defaultFontStacks?.sans ?? ["system-ui", "sans-serif"]);
  const motionProfile = motionAxis.profile ?? preset.motionProfile;
  const profileDefaults = defaultMotionProfiles[motionProfile];

  const baseRadius = override?.geometry?.radiusBase ?? config.geometry.radiusBase;
  const radiusMultiplier = geometryScale.radiusMultiplier ?? preset.radiusMultiplier;
  const effectiveRadius = radiusMultiplier === 0 ? 0 : Math.round(baseRadius * radiusMultiplier);

  return {
    version: "1.0",
    preset: presetName,
    palette: {
      brand: override?.palette?.brand ?? config.palette.brand,
      neutral: override?.palette?.neutral ?? config.palette.neutral,
    },
    typography: {
      fontFamily: {
        sans: resolvedSans,
        display:
          typographyScale.fontFamily?.display ??
          presetType?.defaultFontStacks?.display ??
          resolvedSans,
        serif: typographyScale.fontFamily?.serif ??
          presetType?.defaultFontStacks?.serif ?? ["Georgia", "serif"],
        mono: typographyScale.fontFamily?.mono ??
          presetType?.defaultFontStacks?.mono ?? ["ui-monospace", "SFMono-Regular", "monospace"],
      },
      roles: {
        body: typographyScale.roles?.body ?? presetType?.bodyRole ?? "sans",
        heading: typographyScale.roles?.heading ?? presetType?.headingRole ?? "sans",
        ui: typographyScale.roles?.ui ?? presetType?.uiRole ?? "sans",
      },
      baseSize: override?.typography?.baseSize ?? config.typography.baseSize,
      scaleRatio: typographyScale.scaleRatio ?? presetType?.scaleRatio ?? 1.2,
      weights: {
        regular: typographyScale.weights?.regular ?? presetType?.weights?.regular ?? 400,
        medium: typographyScale.weights?.medium ?? presetType?.weights?.medium ?? 500,
        semibold: typographyScale.weights?.semibold ?? presetType?.weights?.semibold ?? 600,
        bold: typographyScale.weights?.bold ?? presetType?.weights?.bold ?? 700,
      },
      lineHeightScale: typographyScale.lineHeightScale ?? presetType?.lineHeightScale ?? 1.45,
      letterSpacingOffset:
        typographyScale.letterSpacingOffset ?? presetType?.letterSpacingOffset ?? 0,
      headingLetterSpacing: typographyScale.headingLetterSpacing,
      headingTransform: typographyScale.headingTransform ?? "none",
      uiTransform: typographyScale.uiTransform ?? "none",
      tabularNumerals: typographyScale.tabularNumerals ?? true,
      opticalSizing: typographyScale.opticalSizing ?? true,
      maxFontScale: typographyScale.maxFontScale ?? 2,
    },
    geometry: {
      spacingUnit: override?.geometry?.spacingUnit ?? config.geometry.spacingUnit,
      radiusBase: effectiveRadius,
      radiusMultiplier,
      density: geometryScale.density ?? "comfortable",
      concentricRadius: geometryScale.concentricRadius ?? true,
      touchTargetMin: geometryScale.touchTargetMin ?? 44,
      controlHeightRatio: geometryScale.controlHeightRatio ?? 1,
      borderRadiusCap: geometryScale.borderRadiusCap ?? preset.borderRadiusCap ?? 9999,
    },
    color: {
      scheme: colorAxis.scheme ?? "system",
      contrast: colorAxis.contrast ?? preset.color.contrast,
      darkModel: colorAxis.darkModel ?? preset.color.darkModel,
      semantic: {
        secondary: colorAxis.semantic?.secondary,
        accent: colorAxis.semantic?.accent,
        success: colorAxis.semantic?.success,
        warning: colorAxis.semantic?.warning,
        danger: colorAxis.semantic?.danger,
        info: colorAxis.semantic?.info,
      },
      canvas: { light: colorAxis.canvas?.light, dark: colorAxis.canvas?.dark },
      brand: { light: colorAxis.brand?.light, dark: colorAxis.brand?.dark },
      surface: { light: colorAxis.surface?.light, dark: colorAxis.surface?.dark },
      surfaceRecessed: {
        light: colorAxis.surfaceRecessed?.light,
        dark: colorAxis.surfaceRecessed?.dark,
      },
      foreground: { light: colorAxis.foreground?.light, dark: colorAxis.foreground?.dark },
      foregroundMuted: {
        light: colorAxis.foregroundMuted?.light,
        dark: colorAxis.foregroundMuted?.dark,
      },
      border: { light: colorAxis.border?.light, dark: colorAxis.border?.dark },
      preserveBrandSeed: colorAxis.preserveBrandSeed ?? false,
      chromaScale: colorAxis.chromaScale ?? preset.color.chromaScale,
    },
    surface: {
      material: surfaceAxis.material ?? preset.surface.material,
      translucency: {
        opacity: surfaceAxis.translucency?.opacity ?? preset.surface.translucency.opacity,
        blur: surfaceAxis.translucency?.blur ?? preset.surface.translucency.blur,
        saturation: surfaceAxis.translucency?.saturation ?? preset.surface.translucency.saturation,
        tintStrength:
          surfaceAxis.translucency?.tintStrength ?? preset.surface.translucency.tintStrength,
      },
      refraction: {
        index: surfaceAxis.refraction?.index ?? preset.surface.refraction.index,
        specularIntensity:
          surfaceAxis.refraction?.specularIntensity ?? preset.surface.refraction.specularIntensity,
        fresnelEdge: surfaceAxis.refraction?.fresnelEdge ?? preset.surface.refraction.fresnelEdge,
        chromaticAberration:
          surfaceAxis.refraction?.chromaticAberration ??
          preset.surface.refraction.chromaticAberration,
        lightAngle: surfaceAxis.refraction?.lightAngle ?? preset.surface.refraction.lightAngle,
      },
      border: {
        width: surfaceAxis.border?.width ?? preset.surface.border.width,
        style: surfaceAxis.border?.style ?? preset.surface.border.style,
        opacity: surfaceAxis.border?.opacity ?? preset.surface.border.opacity,
        colorMode: surfaceAxis.border?.colorMode ?? preset.surface.border.colorMode,
      },
      elevation: {
        model: surfaceAxis.elevation?.model ?? preset.surface.elevation.model,
        intensity: surfaceAxis.elevation?.intensity ?? preset.surface.elevation.intensity,
        offsetScale: surfaceAxis.elevation?.offsetScale ?? preset.surface.elevation.offsetScale,
        shadowTint: surfaceAxis.elevation?.shadowTint ?? preset.surface.elevation.shadowTint,
      },
      texture: {
        noiseOpacity: surfaceAxis.texture?.noiseOpacity ?? preset.surface.texture.noiseOpacity,
        grainScale: surfaceAxis.texture?.grainScale ?? preset.surface.texture.grainScale,
      },
    },
    motion: {
      profile: motionProfile,
      durationScale: motionAxis.durationScale ?? profileDefaults.durationScale,
      springs: {
        micro: motionAxis.springs?.micro ?? profileDefaults.springs.micro,
        standard: motionAxis.springs?.standard ?? profileDefaults.springs.standard,
        expressive: motionAxis.springs?.expressive ?? profileDefaults.springs.expressive,
      },
      easing: {
        enter: motionAxis.easing?.enter ?? profileDefaults.easing.enter,
        exit: motionAxis.easing?.exit ?? profileDefaults.easing.exit,
        standard: motionAxis.easing?.standard ?? profileDefaults.easing.standard,
      },
      reducedMotion: motionAxis.reducedMotion ?? "system",
      layoutTransitions: motionAxis.layoutTransitions ?? true,
    },
    interaction: {
      press: {
        scale: interactionAxis.press?.scale ?? preset.interaction.press.scale,
        opacity: interactionAxis.press?.opacity ?? preset.interaction.press.opacity,
        effect: interactionAxis.press?.effect ?? preset.interaction.press.effect,
      },
      hover: {
        lift: interactionAxis.hover?.lift ?? preset.interaction.hover.lift,
        glow: interactionAxis.hover?.glow ?? preset.interaction.hover.glow,
        magnetism: interactionAxis.hover?.magnetism ?? preset.interaction.hover.magnetism,
      },
      focusRing: {
        width: interactionAxis.focusRing?.width ?? preset.interaction.focusRing.width,
        offset: interactionAxis.focusRing?.offset ?? preset.interaction.focusRing.offset,
        style: interactionAxis.focusRing?.style ?? preset.interaction.focusRing.style,
        visibility:
          interactionAxis.focusRing?.visibility ?? preset.interaction.focusRing.visibility,
      },
      haptics: {
        enabled: interactionAxis.haptics?.enabled ?? true,
        intensity: interactionAxis.haptics?.intensity ?? "standard",
      },
      audio: {
        enabled: interactionAxis.audio?.enabled ?? false,
        profile: interactionAxis.audio?.profile ?? "none",
      },
      gestures: {
        enabled: interactionAxis.gestures?.enabled ?? true,
        swipeThresholdPx: interactionAxis.gestures?.swipeThresholdPx ?? 48,
        swipeVelocityPxPerSec: interactionAxis.gestures?.swipeVelocityPxPerSec ?? 520,
        longPressDelayMs: interactionAxis.gestures?.longPressDelayMs ?? 480,
        doubleTapWindowMs: interactionAxis.gestures?.doubleTapWindowMs ?? 300,
        pinchZoom: interactionAxis.gestures?.pinchZoom ?? true,
        rubberBand: interactionAxis.gestures?.rubberBand ?? true,
        pullToRefresh: interactionAxis.gestures?.pullToRefresh ?? true,
      },
      dragAndDrop: {
        enabled: interactionAxis.dragAndDrop?.enabled ?? true,
        activationDistancePx: interactionAxis.dragAndDrop?.activationDistancePx ?? 6,
        touchLongPressToDrag: interactionAxis.dragAndDrop?.touchLongPressToDrag ?? true,
        dropPreviewStyle: interactionAxis.dragAndDrop?.dropPreviewStyle ?? "line",
        autoScrollEdgePx: interactionAxis.dragAndDrop?.autoScrollEdgePx ?? 48,
      },
      resizing: {
        enabled: interactionAxis.resizing?.enabled ?? true,
        handleHitWidthPx: interactionAxis.resizing?.handleHitWidthPx ?? 10,
        snapToGridPx: interactionAxis.resizing?.snapToGridPx ?? 0,
        doubleClickReset: interactionAxis.resizing?.doubleClickReset ?? true,
        showDimensionHud: interactionAxis.resizing?.showDimensionHud ?? true,
      },
      scrubbing: {
        enabled: interactionAxis.scrubbing?.enabled ?? true,
        sensitivity: interactionAxis.scrubbing?.sensitivity ?? 1,
        fineMultiplier: interactionAxis.scrubbing?.fineMultiplier ?? 0.1,
        coarseMultiplier: interactionAxis.scrubbing?.coarseMultiplier ?? 10,
        holdRepeatDelayMs: interactionAxis.scrubbing?.holdRepeatDelayMs ?? 380,
        holdRepeatIntervalMs: interactionAxis.scrubbing?.holdRepeatIntervalMs ?? 75,
      },
    },
    layout: {
      breakpoints: {
        sm: layoutAxis.breakpoints?.sm ?? defaultBreakpoints.sm,
        md: layoutAxis.breakpoints?.md ?? defaultBreakpoints.md,
        lg: layoutAxis.breakpoints?.lg ?? defaultBreakpoints.lg,
        xl: layoutAxis.breakpoints?.xl ?? defaultBreakpoints.xl,
        xxl: layoutAxis.breakpoints?.xxl ?? defaultBreakpoints.xxl,
      },
      direction: layoutAxis.direction ?? "auto",
      safeArea: layoutAxis.safeArea ?? "auto",
      zIndex: {
        sticky: layoutAxis.zIndex?.sticky ?? defaultZIndex.sticky,
        dropdown: layoutAxis.zIndex?.dropdown ?? defaultZIndex.dropdown,
        overlay: layoutAxis.zIndex?.overlay ?? defaultZIndex.overlay,
        modal: layoutAxis.zIndex?.modal ?? defaultZIndex.modal,
        popover: layoutAxis.zIndex?.popover ?? defaultZIndex.popover,
        toast: layoutAxis.zIndex?.toast ?? defaultZIndex.toast,
        tooltip: layoutAxis.zIndex?.tooltip ?? defaultZIndex.tooltip,
      },
      scrollbar: layoutAxis.scrollbar ?? "overlay-thin",
      adaptivePresentation: layoutAxis.adaptivePresentation ?? "auto",
    },
    icons: {
      strokeWidth: iconsAxis.strokeWidth ?? preset.icons?.strokeWidth ?? 1.75,
      lineCap: iconsAxis.lineCap ?? preset.icons?.lineCap ?? "round",
      opticalWeightMatch: iconsAxis.opticalWeightMatch ?? true,
      defaultSize: iconsAxis.defaultSize ?? 20,
    },
    defaults: {
      button: {
        emphasis: defaultsAxis.button?.emphasis ?? preset.defaults.button.emphasis,
        shape: defaultsAxis.button?.shape ?? "rounded",
        fontWeight: defaultsAxis.button?.fontWeight ?? "semibold",
        textTransform: defaultsAxis.button?.textTransform ?? "none",
      },
      input: {
        emphasis: defaultsAxis.input?.emphasis ?? preset.defaults.input.emphasis,
        shape: defaultsAxis.input?.shape ?? "rounded",
        borderless: defaultsAxis.input?.borderless ?? false,
      },
      card: {
        emphasis: defaultsAxis.card?.emphasis ?? "soft",
        tier: defaultsAxis.card?.tier ?? "raised",
        radius: defaultsAxis.card?.radius ?? "lg",
      },
      badge: {
        emphasis: defaultsAxis.badge?.emphasis ?? "solid",
        shape: defaultsAxis.badge?.shape ?? "pill",
        textTransform: defaultsAxis.badge?.textTransform ?? "none",
      },
      tabs: { variant: defaultsAxis.tabs?.variant ?? "underline" },
      avatar: { shape: defaultsAxis.avatar?.shape ?? "circle" },
      sheet: {
        backdropBlur: defaultsAxis.sheet?.backdropBlur ?? preset.defaults.sheet.backdropBlur,
      },
      toast: { position: defaultsAxis.toast?.position ?? "bottom-end" },
      switch: { shape: defaultsAxis.switch?.shape ?? "pill" },
      date: { firstDayOfWeek: defaultsAxis.date?.firstDayOfWeek ?? 0 },
    },
  };
}
