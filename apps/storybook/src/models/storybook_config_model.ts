import { ConfigController } from "@voloux/ui/config";
import { BaseModel } from "@voloux/ui/core";

import { defaultStorybookConfig } from "../constants/default_storybook_config.ts";

import type { ResolvedVolouxConfig, VolouxConfig, VolouxPreset } from "@voloux/ui/config";

import type { FlatConfigControls } from "../types/flat_config_controls.js";
import type { StorybookBackdropMode } from "../types/storybook_backdrop_mode.js";
import type { StorybookConfigSnapshot } from "../types/storybook_config_snapshot.js";
import type { StorybookToolbarContrast } from "../types/storybook_toolbar_contrast.js";
import type { StorybookToolbarMotionProfile } from "../types/storybook_toolbar_motion_profile.js";
import type { StorybookToolbarValues } from "../types/storybook_toolbar_values.js";

export class StorybookConfigModel extends BaseModel<StorybookConfigSnapshot> {
  static readonly STORAGE_KEY = "voloux.storybook.config.v1";

  #lastToolbarValues: StorybookToolbarValues | undefined = undefined;

  constructor(
    initialSnapshot: StorybookConfigSnapshot = {
      controls: undefined,
      backdropPreference: "auto",
      lastToolbarSignature: undefined,
    },
  ) {
    super(initialSnapshot);
  }

  static isBackdropMode(value: unknown): value is StorybookBackdropMode {
    return value === "auto" || value === "canvas" || value === "ambient-mesh";
  }

  static buildToolbarSignature(values: StorybookToolbarValues): string {
    return `${values.preset}|${values.scheme}|${values.contrast}|${values.density}|${values.direction}|${values.motionProfile}|${values.backdrop}`;
  }

  static buildToolbarControls(values: StorybookToolbarValues): FlatConfigControls {
    const isDefaultPreset = values.preset === defaultStorybookConfig.preset;
    const baseConfig: VolouxConfig = isDefaultPreset
      ? {
          ...defaultStorybookConfig,
          color: {
            ...defaultStorybookConfig.color,
            scheme: values.scheme,
            ...(values.contrast === "preset" ? {} : { contrast: values.contrast }),
          },
          geometryScale: { ...defaultStorybookConfig.geometryScale, density: values.density },
          layout: { ...defaultStorybookConfig.layout, direction: values.direction },
          ...(values.motionProfile === "preset"
            ? {}
            : { motion: { profile: values.motionProfile } }),
        }
      : {
          $schema: defaultStorybookConfig.$schema,
          version: "1.0",
          preset: values.preset,
          palette: defaultStorybookConfig.palette,
          typography: defaultStorybookConfig.typography,
          typographyScale: {
            fontFamily: defaultStorybookConfig.typographyScale?.fontFamily,
            tabularNumerals: true,
            opticalSizing: true,
          },
          geometry: defaultStorybookConfig.geometry,
          color: {
            scheme: values.scheme,
            ...(values.contrast === "preset" ? {} : { contrast: values.contrast }),
            ...(defaultStorybookConfig.color?.semantic !== undefined
              ? { semantic: defaultStorybookConfig.color.semantic }
              : {}),
            preserveBrandSeed: true,
          },
          geometryScale: { density: values.density },
          layout: { direction: values.direction },
          ...(values.motionProfile === "preset"
            ? {}
            : { motion: { profile: values.motionProfile } }),
        };
    return StorybookConfigModel.toFlatControls(ConfigController.resolve(baseConfig));
  }

  static applyPresetChangePreservingBrand(
    current: FlatConfigControls,
    nextPreset: VolouxPreset,
    toolbarContrast?: StorybookToolbarContrast,
    toolbarMotionProfile?: StorybookToolbarMotionProfile,
  ): FlatConfigControls {
    const preserved = StorybookConfigModel.fromFlatControls(current);
    const colorConfig: NonNullable<VolouxConfig["color"]> = {
      scheme: current.colorScheme,
      ...(toolbarContrast !== undefined && toolbarContrast !== "preset"
        ? { contrast: toolbarContrast }
        : {}),
      ...(preserved.color?.semantic !== undefined ? { semantic: preserved.color.semantic } : {}),
      preserveBrandSeed: preserved.color?.preserveBrandSeed ?? true,
    };

    const resolved = ConfigController.resolve({
      $schema: defaultStorybookConfig.$schema,
      version: "1.0",
      preset: nextPreset,
      palette: preserved.palette,
      typography: defaultStorybookConfig.typography,
      typographyScale: {
        fontFamily: defaultStorybookConfig.typographyScale?.fontFamily,
        tabularNumerals: true,
        opticalSizing: true,
      },
      geometry: defaultStorybookConfig.geometry,
      geometryScale: { density: current.density },
      color: colorConfig,
      layout: { direction: current.direction },
      interaction: {
        ...(preserved.interaction?.haptics !== undefined
          ? { haptics: preserved.interaction.haptics }
          : {}),
        ...(preserved.interaction?.audio !== undefined
          ? { audio: preserved.interaction.audio }
          : {}),
        ...(preserved.interaction?.gestures !== undefined
          ? { gestures: preserved.interaction.gestures }
          : {}),
        ...(preserved.interaction?.dragAndDrop !== undefined
          ? { dragAndDrop: preserved.interaction.dragAndDrop }
          : {}),
        ...(preserved.interaction?.resizing !== undefined
          ? { resizing: preserved.interaction.resizing }
          : {}),
        ...(preserved.interaction?.scrubbing !== undefined
          ? { scrubbing: preserved.interaction.scrubbing }
          : {}),
      },
      ...(toolbarMotionProfile !== undefined && toolbarMotionProfile !== "preset"
        ? { motion: { profile: toolbarMotionProfile } }
        : {}),
    });
    return StorybookConfigModel.toFlatControls(resolved);
  }

  static applyMotionProfilePatch(
    current: FlatConfigControls,
    nextProfile: Exclude<StorybookToolbarMotionProfile, "preset">,
  ): FlatConfigControls {
    const motionDefaults = StorybookConfigModel.toFlatControls(
      ConfigController.resolve({ ...defaultStorybookConfig, motion: { profile: nextProfile } }),
    );
    return {
      ...current,
      motionProfile: nextProfile,
      durationScale: motionDefaults.durationScale,
      springMicroStiffness: motionDefaults.springMicroStiffness,
      springMicroDamping: motionDefaults.springMicroDamping,
      springMicroMass: motionDefaults.springMicroMass,
      springStandardStiffness: motionDefaults.springStandardStiffness,
      springStandardDamping: motionDefaults.springStandardDamping,
      springStandardMass: motionDefaults.springStandardMass,
      springExpressiveStiffness: motionDefaults.springExpressiveStiffness,
      springExpressiveDamping: motionDefaults.springExpressiveDamping,
      springExpressiveMass: motionDefaults.springExpressiveMass,
    };
  }

  static toFlatControls(resolved: ResolvedVolouxConfig): FlatConfigControls {
    const lightAngle = resolved.surface.refraction.lightAngle;
    const lightAngleMode: "pointer-reactive" | "fixed" =
      typeof lightAngle === "number" ? "fixed" : lightAngle;
    const radiusBase =
      resolved.geometry.radiusMultiplier > 0
        ? Math.min(
            9999,
            Math.round(resolved.geometry.radiusBase / resolved.geometry.radiusMultiplier),
          )
        : resolved.geometry.radiusBase;

    return {
      preset: resolved.preset,
      brandColor: resolved.palette.brand,
      neutralColor: resolved.palette.neutral,
      sansFontFamily: resolved.typography.fontFamily.sans.join(", "),
      baseSize: resolved.typography.baseSize,
      spacingUnit: resolved.geometry.spacingUnit,
      radiusBase,

      colorScheme: resolved.color.scheme,
      contrastMode: resolved.color.contrast,
      darkModel: resolved.color.darkModel,
      chromaScale: resolved.color.chromaScale,
      secondaryColor: resolved.color.semantic.secondary ?? "",
      accentColor: resolved.color.semantic.accent ?? "",
      successColor: resolved.color.semantic.success ?? "",
      warningColor: resolved.color.semantic.warning ?? "",
      dangerColor: resolved.color.semantic.danger ?? "",
      infoColor: resolved.color.semantic.info ?? "",
      canvasLight: resolved.color.canvas.light ?? "",
      canvasDark: resolved.color.canvas.dark ?? "",
      brandLight: resolved.color.brand.light ?? "",
      brandDark: resolved.color.brand.dark ?? "",
      surfaceLight: resolved.color.surface.light ?? "",
      surfaceDark: resolved.color.surface.dark ?? "",
      surfaceRecessedLight: resolved.color.surfaceRecessed.light ?? "",
      surfaceRecessedDark: resolved.color.surfaceRecessed.dark ?? "",
      foregroundLight: resolved.color.foreground.light ?? "",
      foregroundDark: resolved.color.foreground.dark ?? "",
      foregroundMutedLight: resolved.color.foregroundMuted.light ?? "",
      foregroundMutedDark: resolved.color.foregroundMuted.dark ?? "",
      borderLight: resolved.color.border.light ?? "",
      borderDark: resolved.color.border.dark ?? "",
      borderStrongLight: resolved.color.borderStrong.light ?? "",
      borderStrongDark: resolved.color.borderStrong.dark ?? "",
      focusRingColorLight: resolved.color.focusRing.light ?? "",
      focusRingColorDark: resolved.color.focusRing.dark ?? "",
      scrimLight: resolved.color.scrim.light ?? "",
      scrimDark: resolved.color.scrim.dark ?? "",
      preserveBrandSeed: resolved.color.preserveBrandSeed,
      wideGamut: resolved.color.wideGamut,
      hueTintedNeutrals: resolved.color.hueTintedNeutrals,
      respectSystemContrast: resolved.color.respectSystemContrast,

      material: resolved.surface.material,
      translucencyOpacity: resolved.surface.translucency.opacity,
      translucencyBlur: resolved.surface.translucency.blur,
      translucencySaturation: resolved.surface.translucency.saturation,
      translucencyTintStrength: resolved.surface.translucency.tintStrength,
      specularIntensity: resolved.surface.refraction.specularIntensity,
      fresnelEdge: resolved.surface.refraction.fresnelEdge,
      lightAngleMode,
      lightAngleDeg: typeof lightAngle === "number" ? lightAngle : 135,
      borderWidth: resolved.surface.border.width,
      borderStyle: resolved.surface.border.style,
      borderOpacity: resolved.surface.border.opacity,
      borderColorMode: resolved.surface.border.colorMode,
      elevationModel: resolved.surface.elevation.model,
      elevationIntensity: resolved.surface.elevation.intensity,
      elevationOffsetScale: resolved.surface.elevation.offsetScale,
      elevationShadowTint: resolved.surface.elevation.shadowTint,
      noiseOpacity: resolved.surface.texture.noiseOpacity,
      grainScale: resolved.surface.texture.grainScale,

      displayFontFamily: resolved.typography.fontFamily.display.join(", "),
      serifFontFamily: resolved.typography.fontFamily.serif.join(", "),
      monoFontFamily: resolved.typography.fontFamily.mono.join(", "),
      bodyFontRole: resolved.typography.roles.body,
      headingFontRole: resolved.typography.roles.heading,
      uiFontRole: resolved.typography.roles.ui,
      quoteFontRole: resolved.typography.roles.quote,
      scaleRatio: resolved.typography.scaleRatio,
      weightRegular: resolved.typography.weights.regular,
      weightMedium: resolved.typography.weights.medium,
      weightSemibold: resolved.typography.weights.semibold,
      weightBold: resolved.typography.weights.bold,
      lineHeightScale: resolved.typography.lineHeightScale,
      letterSpacingOffset: resolved.typography.letterSpacingOffset,
      headingLetterSpacing: resolved.typography.headingLetterSpacing,
      headingTransform: resolved.typography.headingTransform,
      uiTransform: resolved.typography.uiTransform,
      overlineTransform: resolved.typography.overlineTransform,
      tabularNumerals: resolved.typography.tabularNumerals,
      opticalSizing: resolved.typography.opticalSizing,
      maxFontScale: resolved.typography.maxFontScale,
      preventWeightShift: resolved.typography.preventWeightShift,
      textWrapHeadings: resolved.typography.textWrapHeadings,
      textWrapBody: resolved.typography.textWrapBody,

      density: resolved.geometry.density,
      concentricRadius: resolved.geometry.concentricRadius,
      concentricRadiusFloor: resolved.geometry.concentricRadiusFloor,
      opticalIconPadding: resolved.geometry.opticalIconPadding,
      touchTargetMin: resolved.geometry.touchTargetMin,
      controlHeightRatio: resolved.geometry.controlHeightRatio,
      borderRadiusCap: resolved.geometry.borderRadiusCap,
      radiusMultiplier: resolved.geometry.radiusMultiplier,

      motionProfile: resolved.motion.profile,
      durationScale: resolved.motion.durationScale,
      springMicroStiffness: resolved.motion.springs.micro.stiffness,
      springMicroDamping: resolved.motion.springs.micro.damping,
      springMicroMass: resolved.motion.springs.micro.mass,
      springStandardStiffness: resolved.motion.springs.standard.stiffness,
      springStandardDamping: resolved.motion.springs.standard.damping,
      springStandardMass: resolved.motion.springs.standard.mass,
      springExpressiveStiffness: resolved.motion.springs.expressive.stiffness,
      springExpressiveDamping: resolved.motion.springs.expressive.damping,
      springExpressiveMass: resolved.motion.springs.expressive.mass,
      easingEnter: resolved.motion.easing.enter.join(", "),
      easingExit: resolved.motion.easing.exit.join(", "),
      easingStandard: resolved.motion.easing.standard.join(", "),
      reducedMotion: resolved.motion.reducedMotion,
      layoutTransitions: resolved.motion.layoutTransitions,
      atomicThemeSwitch: resolved.motion.atomicThemeSwitch,
      pauseOffscreenAnimations: resolved.motion.pauseOffscreenAnimations,

      pressScale: resolved.interaction.press.scale,
      pressOpacity: resolved.interaction.press.opacity,
      pressEffect: resolved.interaction.press.effect,
      hoverLift: resolved.interaction.hover.lift,
      hoverGlow: resolved.interaction.hover.glow,
      hoverMagnetism: resolved.interaction.hover.magnetism,
      focusRingWidth: resolved.interaction.focusRing.width,
      focusRingOffset: resolved.interaction.focusRing.offset,
      focusRingStyle: resolved.interaction.focusRing.style,
      focusRingVisibility: resolved.interaction.focusRing.visibility,
      disabledOpacity: resolved.interaction.disabledOpacity,
      hapticsIntensity: resolved.interaction.haptics,
      audioProfile: resolved.interaction.audio,
      gesturesEnabled: resolved.interaction.gestures.enabled,
      gesturesSwipeThresholdPx: resolved.interaction.gestures.swipeThresholdPx,
      gesturesSwipeVelocityPxPerSec: resolved.interaction.gestures.swipeVelocityPxPerSec,
      gesturesLongPressDelayMs: resolved.interaction.gestures.longPressDelayMs,
      gesturesDoubleTapWindowMs: resolved.interaction.gestures.doubleTapWindowMs,
      gesturesPinchZoom: resolved.interaction.gestures.pinchZoom,
      gesturesRubberBand: resolved.interaction.gestures.rubberBand,
      gesturesPullToRefresh: resolved.interaction.gestures.pullToRefresh,
      dragAndDropEnabled: resolved.interaction.dragAndDrop.enabled,
      dragAndDropActivationDistancePx: resolved.interaction.dragAndDrop.activationDistancePx,
      dragAndDropTouchLongPressToDrag: resolved.interaction.dragAndDrop.touchLongPressToDrag,
      dragAndDropDropPreviewStyle: resolved.interaction.dragAndDrop.dropPreviewStyle,
      dragAndDropAutoScrollEdgePx: resolved.interaction.dragAndDrop.autoScrollEdgePx,
      resizingEnabled: resolved.interaction.resizing.enabled,
      resizingHandleHitWidthPx: resolved.interaction.resizing.handleHitWidthPx,
      resizingSnapToGridPx: resolved.interaction.resizing.snapToGridPx,
      resizingDoubleClickReset: resolved.interaction.resizing.doubleClickReset,
      resizingShowDimensionHud: resolved.interaction.resizing.showDimensionHud,
      scrubbingEnabled: resolved.interaction.scrubbing.enabled,
      scrubbingSensitivity: resolved.interaction.scrubbing.sensitivity,
      scrubbingFineMultiplier: resolved.interaction.scrubbing.fineMultiplier,
      scrubbingCoarseMultiplier: resolved.interaction.scrubbing.coarseMultiplier,
      scrubbingHoldRepeatDelayMs: resolved.interaction.scrubbing.holdRepeatDelayMs,
      scrubbingHoldRepeatIntervalMs: resolved.interaction.scrubbing.holdRepeatIntervalMs,
      pressDragSlopPx: resolved.interaction.press.dragSlopPx,
      pressTouchSyntheticMouseDelayMs: resolved.interaction.press.touchSyntheticMouseDelayMs,
      menuOpenOnPointerDown: resolved.interaction.menuOpenOnPointerDown,
      overlayOutsidePressMode: resolved.interaction.overlayOutsidePressMode,
      shortcutsEnabled: resolved.interaction.shortcuts.enabled,
      shortcutsChordTimeoutMs: resolved.interaction.shortcuts.chordTimeoutMs,
      diagnostics: resolved.interaction.diagnostics,

      breakpointSm: resolved.layout.breakpoints.sm,
      breakpointMd: resolved.layout.breakpoints.md,
      breakpointLg: resolved.layout.breakpoints.lg,
      breakpointXl: resolved.layout.breakpoints.xl,
      breakpointXxl: resolved.layout.breakpoints.xxl,
      direction: resolved.layout.direction,
      safeArea: resolved.layout.safeArea,
      zIndexSticky: resolved.layout.zIndex.sticky,
      zIndexDropdown: resolved.layout.zIndex.dropdown,
      zIndexOverlay: resolved.layout.zIndex.overlay,
      zIndexModal: resolved.layout.zIndex.modal,
      zIndexPopover: resolved.layout.zIndex.popover,
      zIndexToast: resolved.layout.zIndex.toast,
      zIndexTooltip: resolved.layout.zIndex.tooltip,
      scrollbar: resolved.layout.scrollbar,
      adaptivePresentation: resolved.layout.adaptivePresentation,
      cssLayer: resolved.layout.cssLayer,
      topLayer: resolved.layout.topLayer,
      anchorPositioning: resolved.layout.anchorPositioning,
      containerQueries: resolved.layout.containerQueries,

      iconStrokeWidth: resolved.icons.strokeWidth,
      iconLineCap: resolved.icons.lineCap,
      iconOpticalWeightMatch: resolved.icons.opticalWeightMatch,
      iconDefaultSize: resolved.icons.defaultSize,
      iconAutoMirrorDirectional: resolved.icons.autoMirrorDirectionalIcons,

      defaultButtonEmphasis: resolved.defaults.button.emphasis,
      defaultButtonShape: resolved.defaults.button.shape,
      defaultButtonFontWeight: resolved.defaults.button.fontWeight,
      defaultButtonTextTransform: resolved.defaults.button.textTransform,
      defaultInputEmphasis: resolved.defaults.input.emphasis,
      defaultInputShape: resolved.defaults.input.shape,
      defaultInputBorderless: resolved.defaults.input.borderless,
      defaultInputFill: resolved.defaults.input.fill,
      defaultCardEmphasis: resolved.defaults.card.emphasis,
      defaultCardTier: resolved.defaults.card.tier,
      defaultCardRadius: resolved.defaults.card.radius,
      defaultBadgeEmphasis: resolved.defaults.badge.emphasis,
      defaultBadgeShape: resolved.defaults.badge.shape,
      defaultBadgeTextTransform: resolved.defaults.badge.textTransform,
      defaultTabsVariant: resolved.defaults.tabs.variant,
      defaultAvatarShape: resolved.defaults.avatar.shape,
      defaultSheetBackdropBlur: resolved.defaults.sheet.backdropBlur,
      defaultToastPosition: resolved.defaults.toast.position,
      defaultSwitchShape: resolved.defaults.switch.shape,
      defaultChipShape: resolved.defaults.chip.shape,
      defaultLinkTone: resolved.defaults.link.tone,
      defaultLinkUnderline: resolved.defaults.link.underline,
      defaultFirstDayOfWeek: resolved.defaults.date.firstDayOfWeek,
      tokenButtonRadius: resolved.defaults.tokens.buttonRadius ?? "",
      tokenInputRadius: resolved.defaults.tokens.inputRadius ?? "",
      tokenCardRadius: resolved.defaults.tokens.cardRadius ?? "",
      tokenModalRadius: resolved.defaults.tokens.modalRadius ?? "",
      tokenPopoverRadius: resolved.defaults.tokens.popoverRadius ?? "",
      tokenToastRadius: resolved.defaults.tokens.toastRadius ?? "",
      defaultToastStacked: resolved.defaults.toast.stacked,
      defaultToastHotkey: resolved.defaults.toast.hotkey,
      defaultDateSegmented: resolved.defaults.date.segmented,
      defaultDateCalendar: resolved.defaults.date.calendar,
      defaultDateTimeZone: resolved.defaults.date.timeZone ?? "",
      defaultTooltipWarmupDelayMs: resolved.defaults.tooltip.warmupDelayMs,
      defaultTooltipCooldownMs: resolved.defaults.tooltip.cooldownMs,
      defaultSelectNativeProgressive: resolved.defaults.select.nativeProgressive,
      defaultFormFieldValidationMode: resolved.defaults.formField.validationMode,
      tokenButtonBg: resolved.defaults.tokens.buttonBg ?? "",
      tokenInputBg: resolved.defaults.tokens.inputBg ?? "",
      tokenCardBg: resolved.defaults.tokens.cardBg ?? "",
    };
  }

  static fromFlatControls(controls: FlatConfigControls): VolouxConfig {
    const brand = ConfigController.isValidColorInput(controls.brandColor)
      ? controls.brandColor
      : "#122645";
    const neutral = ConfigController.isValidColorInput(controls.neutralColor)
      ? controls.neutralColor
      : "#56606D";
    const componentTokens = Object.fromEntries(
      Object.entries({
        buttonBg: StorybookConfigModel.#optionalToken(controls.tokenButtonBg),
        buttonRadius: StorybookConfigModel.#optionalToken(controls.tokenButtonRadius),
        cardBg: StorybookConfigModel.#optionalToken(controls.tokenCardBg),
        cardRadius: StorybookConfigModel.#optionalToken(controls.tokenCardRadius),
        inputBg: StorybookConfigModel.#optionalToken(controls.tokenInputBg),
        inputRadius: StorybookConfigModel.#optionalToken(controls.tokenInputRadius),
        modalRadius: StorybookConfigModel.#optionalToken(controls.tokenModalRadius),
        popoverRadius: StorybookConfigModel.#optionalToken(controls.tokenPopoverRadius),
        toastRadius: StorybookConfigModel.#optionalToken(controls.tokenToastRadius),
      }).filter(([, value]) => value !== undefined),
    );

    return {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: controls.preset,
      palette: { brand, neutral },
      typography: {
        fontFamily: {
          sans: StorybookConfigModel.#splitFonts(controls.sansFontFamily, [
            "Inter",
            "system-ui",
            "sans-serif",
          ]),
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
          secondary: StorybookConfigModel.#optionalColor(controls.secondaryColor),
          accent: StorybookConfigModel.#optionalColor(controls.accentColor),
          success: StorybookConfigModel.#optionalColor(controls.successColor),
          warning: StorybookConfigModel.#optionalColor(controls.warningColor),
          danger: StorybookConfigModel.#optionalColor(controls.dangerColor),
          info: StorybookConfigModel.#optionalColor(controls.infoColor),
        },
        canvas: {
          light: StorybookConfigModel.#optionalColor(controls.canvasLight),
          dark: StorybookConfigModel.#optionalColor(controls.canvasDark),
        },
        brand: {
          light: StorybookConfigModel.#optionalColor(controls.brandLight),
          dark: StorybookConfigModel.#optionalColor(controls.brandDark),
        },
        surface: {
          light: StorybookConfigModel.#optionalColor(controls.surfaceLight),
          dark: StorybookConfigModel.#optionalColor(controls.surfaceDark),
        },
        surfaceRecessed: {
          light: StorybookConfigModel.#optionalColor(controls.surfaceRecessedLight),
          dark: StorybookConfigModel.#optionalColor(controls.surfaceRecessedDark),
        },
        foreground: {
          light: StorybookConfigModel.#optionalColor(controls.foregroundLight),
          dark: StorybookConfigModel.#optionalColor(controls.foregroundDark),
        },
        foregroundMuted: {
          light: StorybookConfigModel.#optionalColor(controls.foregroundMutedLight),
          dark: StorybookConfigModel.#optionalColor(controls.foregroundMutedDark),
        },
        border: {
          light: StorybookConfigModel.#optionalColor(controls.borderLight),
          dark: StorybookConfigModel.#optionalColor(controls.borderDark),
        },
        borderStrong: {
          light: StorybookConfigModel.#optionalColor(controls.borderStrongLight),
          dark: StorybookConfigModel.#optionalColor(controls.borderStrongDark),
        },
        focusRing: {
          light: StorybookConfigModel.#optionalColor(controls.focusRingColorLight),
          dark: StorybookConfigModel.#optionalColor(controls.focusRingColorDark),
        },
        scrim: {
          light: StorybookConfigModel.#optionalColor(controls.scrimLight),
          dark: StorybookConfigModel.#optionalColor(controls.scrimDark),
        },
        preserveBrandSeed: controls.preserveBrandSeed,
        wideGamut: controls.wideGamut,
        hueTintedNeutrals: controls.hueTintedNeutrals,
        respectSystemContrast: controls.respectSystemContrast,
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
          specularIntensity: controls.specularIntensity,
          fresnelEdge: controls.fresnelEdge,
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
          display: StorybookConfigModel.#splitFonts(controls.displayFontFamily, [
            "Inter",
            "sans-serif",
          ]),
          serif: StorybookConfigModel.#splitFonts(controls.serifFontFamily, ["Georgia", "serif"]),
          mono: StorybookConfigModel.#splitFonts(controls.monoFontFamily, [
            "ui-monospace",
            "monospace",
          ]),
        },
        roles: {
          body: controls.bodyFontRole,
          heading: controls.headingFontRole,
          ui: controls.uiFontRole,
          quote: controls.quoteFontRole,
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
        headingLetterSpacing:
          controls.headingLetterSpacing === undefined
            ? undefined
            : Math.max(-0.1, Math.min(0.2, controls.headingLetterSpacing)),
        headingTransform: controls.headingTransform,
        uiTransform: controls.uiTransform,
        overlineTransform: controls.overlineTransform,
        tabularNumerals: controls.tabularNumerals,
        opticalSizing: controls.opticalSizing,
        maxFontScale: controls.maxFontScale,
        preventWeightShift: controls.preventWeightShift,
        textWrapHeadings: controls.textWrapHeadings,
        textWrapBody: controls.textWrapBody,
      },
      geometryScale: {
        density: controls.density,
        concentricRadius: controls.concentricRadius,
        concentricRadiusFloor: controls.concentricRadiusFloor,
        opticalIconPadding: controls.opticalIconPadding,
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
          enter: StorybookConfigModel.#parseCubicBezier(controls.easingEnter, [0.16, 1, 0.3, 1]),
          exit: StorybookConfigModel.#parseCubicBezier(controls.easingExit, [0.4, 0, 1, 1]),
          standard: StorybookConfigModel.#parseCubicBezier(controls.easingStandard, [0.2, 0, 0, 1]),
        },
        reducedMotion: controls.reducedMotion,
        layoutTransitions: controls.layoutTransitions,
        atomicThemeSwitch: controls.atomicThemeSwitch,
        pauseOffscreenAnimations: controls.pauseOffscreenAnimations,
      },
      interaction: {
        press: {
          scale: controls.pressScale,
          opacity: controls.pressOpacity,
          effect: controls.pressEffect,
          dragSlopPx: controls.pressDragSlopPx,
          touchSyntheticMouseDelayMs: controls.pressTouchSyntheticMouseDelayMs,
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
        disabledOpacity: controls.disabledOpacity,
        menuOpenOnPointerDown: controls.menuOpenOnPointerDown,
        overlayOutsidePressMode: controls.overlayOutsidePressMode,
        shortcuts: {
          enabled: controls.shortcutsEnabled,
          chordTimeoutMs: controls.shortcutsChordTimeoutMs,
        },
        diagnostics: controls.diagnostics,
        haptics: controls.hapticsIntensity,
        audio: controls.audioProfile,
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
        cssLayer: controls.cssLayer,
        topLayer: controls.topLayer,
        anchorPositioning: controls.anchorPositioning,
        containerQueries: controls.containerQueries,
      },
      icons: {
        strokeWidth: controls.iconStrokeWidth,
        lineCap: controls.iconLineCap,
        opticalWeightMatch: controls.iconOpticalWeightMatch,
        defaultSize: controls.iconDefaultSize,
        autoMirrorDirectionalIcons: controls.iconAutoMirrorDirectional,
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
          fill: controls.defaultInputFill,
        },
        card: {
          emphasis: controls.defaultCardEmphasis,
          tier: controls.defaultCardTier,
          radius: controls.defaultCardRadius,
        },
        badge: {
          emphasis: controls.defaultBadgeEmphasis,
          shape: controls.defaultBadgeShape,
          textTransform: controls.defaultBadgeTextTransform,
        },
        tabs: { variant: controls.defaultTabsVariant },
        avatar: { shape: controls.defaultAvatarShape },
        sheet: { backdropBlur: controls.defaultSheetBackdropBlur },
        toast: {
          position: controls.defaultToastPosition,
          stacked: controls.defaultToastStacked,
          hotkey: controls.defaultToastHotkey,
        },
        tooltip: {
          warmupDelayMs: controls.defaultTooltipWarmupDelayMs,
          cooldownMs: controls.defaultTooltipCooldownMs,
        },
        select: { nativeProgressive: controls.defaultSelectNativeProgressive },
        formField: { validationMode: controls.defaultFormFieldValidationMode },
        switch: { shape: controls.defaultSwitchShape },
        chip: { shape: controls.defaultChipShape },
        link: { tone: controls.defaultLinkTone, underline: controls.defaultLinkUnderline },
        date: {
          firstDayOfWeek: controls.defaultFirstDayOfWeek,
          segmented: controls.defaultDateSegmented,
          calendar: controls.defaultDateCalendar,
          timeZone: StorybookConfigModel.#optionalToken(controls.defaultDateTimeZone),
        },
        ...(Object.keys(componentTokens).length > 0 ? { tokens: componentTokens } : {}),
      },
    };
  }

  static #optionalToken(value: string): string | undefined {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }

  static #splitFonts(value: string, fallback: readonly string[]): readonly string[] {
    const parsed = value
      .split(",")
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0);
    return parsed.length > 0 ? parsed : fallback;
  }

  static #optionalColor(value: string): string | undefined {
    const trimmed = value.trim();
    return trimmed.length > 0 && ConfigController.isValidColorInput(trimmed) ? trimmed : undefined;
  }

  static #parseCubicBezier(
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

  toFlatControls(resolved: ResolvedVolouxConfig): FlatConfigControls {
    return StorybookConfigModel.toFlatControls(resolved);
  }

  fromFlatControls(controls: FlatConfigControls): VolouxConfig {
    return StorybookConfigModel.fromFlatControls(controls);
  }

  syncToolbar(toolbarValues: StorybookToolbarValues): {
    readonly snapshot: StorybookConfigSnapshot;
    readonly shouldPersist: boolean;
  } {
    const currentSnapshot = this.getState();
    const signature = StorybookConfigModel.buildToolbarSignature(toolbarValues);
    if (signature === currentSnapshot.lastToolbarSignature) {
      return { snapshot: currentSnapshot, shouldPersist: false };
    }

    const previousToolbar = this.#lastToolbarValues;
    this.#lastToolbarValues = toolbarValues;

    if (currentSnapshot.controls === undefined) {
      const nextSnapshot: StorybookConfigSnapshot = {
        controls: StorybookConfigModel.buildToolbarControls(toolbarValues),
        backdropPreference: toolbarValues.backdrop,
        lastToolbarSignature: signature,
      };
      this.setState(nextSnapshot);
      return { snapshot: nextSnapshot, shouldPersist: false };
    }

    if (previousToolbar === undefined) {
      const syncedControls =
        currentSnapshot.controls.colorScheme !== toolbarValues.scheme
          ? { ...currentSnapshot.controls, colorScheme: toolbarValues.scheme }
          : currentSnapshot.controls;
      const nextSnapshot: StorybookConfigSnapshot = {
        ...currentSnapshot,
        controls: syncedControls,
        lastToolbarSignature: signature,
      };
      this.setState(nextSnapshot);
      return { snapshot: nextSnapshot, shouldPersist: false };
    }

    let nextControls = currentSnapshot.controls;
    let nextBackdrop = currentSnapshot.backdropPreference;
    let changed = false;

    if (toolbarValues.preset !== previousToolbar.preset) {
      nextControls = StorybookConfigModel.applyPresetChangePreservingBrand(
        nextControls,
        toolbarValues.preset,
        toolbarValues.contrast,
        toolbarValues.motionProfile,
      );
      changed = true;
    }
    if (toolbarValues.scheme !== previousToolbar.scheme) {
      nextControls = { ...nextControls, colorScheme: toolbarValues.scheme };
      changed = true;
    }
    if (toolbarValues.contrast !== previousToolbar.contrast) {
      const nextContrast =
        toolbarValues.contrast === "preset"
          ? ConfigController.resolve({
              ...defaultStorybookConfig,
              preset: nextControls.preset,
              color: { scheme: nextControls.colorScheme },
            }).color.contrast
          : toolbarValues.contrast;
      nextControls = { ...nextControls, contrastMode: nextContrast };
      changed = true;
    }
    if (toolbarValues.density !== previousToolbar.density) {
      nextControls = { ...nextControls, density: toolbarValues.density };
      changed = true;
    }
    if (toolbarValues.direction !== previousToolbar.direction) {
      nextControls = { ...nextControls, direction: toolbarValues.direction };
      changed = true;
    }
    if (toolbarValues.motionProfile !== previousToolbar.motionProfile) {
      const nextProfile =
        toolbarValues.motionProfile === "preset"
          ? ConfigController.resolve({ ...defaultStorybookConfig, preset: nextControls.preset })
              .motion.profile
          : toolbarValues.motionProfile;
      nextControls = StorybookConfigModel.applyMotionProfilePatch(nextControls, nextProfile);
      changed = true;
    }
    if (toolbarValues.backdrop !== previousToolbar.backdrop) {
      nextBackdrop = toolbarValues.backdrop;
      changed = true;
    }

    const nextSnapshot: StorybookConfigSnapshot = {
      controls: nextControls,
      backdropPreference: nextBackdrop,
      lastToolbarSignature: signature,
    };
    this.setState(nextSnapshot);
    return { snapshot: nextSnapshot, shouldPersist: changed };
  }

  setControls(next: FlatConfigControls): StorybookConfigSnapshot {
    const currentSnapshot = this.getState();
    const current = currentSnapshot.controls;
    const resolvedNext =
      current !== undefined && next.preset !== current.preset
        ? StorybookConfigModel.applyPresetChangePreservingBrand(next, next.preset)
        : next;
    const nextSnapshot: StorybookConfigSnapshot = { ...currentSnapshot, controls: resolvedNext };
    this.setState(nextSnapshot);
    return nextSnapshot;
  }

  setBackdropPreference(nextBackdrop: StorybookBackdropMode): StorybookConfigSnapshot {
    const nextSnapshot: StorybookConfigSnapshot = {
      ...this.getState(),
      backdropPreference: nextBackdrop,
    };
    this.setState(nextSnapshot);
    return nextSnapshot;
  }

  applyJsonConfig(nextConfig: VolouxConfig): StorybookConfigSnapshot {
    const nextResolved = ConfigController.resolve(nextConfig);
    const nextSnapshot: StorybookConfigSnapshot = {
      ...this.getState(),
      controls: StorybookConfigModel.toFlatControls(nextResolved),
    };
    this.setState(nextSnapshot);
    return nextSnapshot;
  }

  resetToToolbar(toolbarValues: StorybookToolbarValues): StorybookConfigSnapshot {
    this.#lastToolbarValues = toolbarValues;
    const signature = StorybookConfigModel.buildToolbarSignature(toolbarValues);
    const nextSnapshot: StorybookConfigSnapshot = {
      controls: StorybookConfigModel.buildToolbarControls(toolbarValues),
      backdropPreference: toolbarValues.backdrop,
      lastToolbarSignature: signature,
    };
    this.setState(nextSnapshot);
    return nextSnapshot;
  }
}
