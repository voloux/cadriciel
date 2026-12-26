import { BaseController } from "../../core/mvc/index.js";
import { defaultBreakpoints } from "../constants/default_breakpoints.js";
import { defaultMotionProfiles } from "../constants/default_motion_profiles.js";
import { defaultZIndex } from "../constants/default_z_index.js";
import { presetDefinitions } from "../constants/preset_definitions.js";
import { validPresets } from "../constants/valid_presets.js";
import { ConfigModel } from "../models/config_model.js";
import { ConfigSchemaModel } from "../models/config_schema_model.js";

import type { ColorInput } from "../types/color_input.js";
import type { ConfigValidationIssue } from "../types/config_validation_issue.js";
import type { ConfigValidationResult } from "../types/config_validation_result.js";
import type { PartialVolouxConfig } from "../types/partial_voloux_config.js";
import type { ResolvedVolouxConfig } from "../types/resolved_voloux_config.js";
import type { VolouxConfig } from "../types/voloux_config.js";

export class ConfigController extends BaseController<ResolvedVolouxConfig, ConfigModel> {
  static readonly #schemaModel = new ConfigSchemaModel();
  static readonly #CSS_IDENTIFIER = /^-?[A-Za-z_\u00A0-\uFFFF][\w\-\u00A0-\uFFFF]*$/u;
  static readonly #DEFAULT_BASE_CONFIG: VolouxConfig = {
    version: "1.0",
    preset: "elevated",
    palette: { brand: "#2563EB", neutral: "#64748B" },
    typography: { fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] }, baseSize: 16 },
    geometry: { spacingUnit: 4, radiusBase: 10 },
  };

  constructor(
    model: ConfigModel = new ConfigModel(
      ConfigController.resolve(),
      ConfigController.#DEFAULT_BASE_CONFIG,
    ),
  ) {
    super(model);
  }

  getResolved(): ResolvedVolouxConfig {
    return this.model.getResolved();
  }

  applyOverride(override: PartialVolouxConfig): ResolvedVolouxConfig {
    const mergedSource = ConfigController.merge(this.model.getSource(), override);
    const resolved = ConfigController.resolve(mergedSource);
    this.model.setResolved(resolved, mergedSource);
    return resolved;
  }

  validateCurrent(): ConfigValidationResult {
    return ConfigController.validate(this.model.getSource());
  }

  static collectIssues(
    input: unknown,
    mode: "full" | "partial" = "full",
  ): readonly ConfigValidationIssue[] {
    return ConfigController.#schemaModel.collectIssues(input, mode);
  }

  /**
   * Validates an untrusted value against the full `VolouxConfig` contract described by
   * `configSchema` (required axes, enum literals, numeric bounds, color formats, and unknown keys
   * at every nesting level) and, when it is valid, resolves it.
   */
  static validate(input: unknown): ConfigValidationResult {
    const issues = ConfigController.collectIssues(input, "full");
    if (!ConfigController.#isValidatedConfig(input, issues.length)) {
      return { ok: false, config: null, issues };
    }
    return { ok: true, config: ConfigController.resolve(input), issues: [] };
  }

  /**
   * Merges a partial override into a base configuration without resolving it. Plain objects merge
   * key by key, primitives and arrays replace the inherited value, and `undefined` fields are
   * ignored.
   */
  static merge(base: VolouxConfig, override: PartialVolouxConfig): VolouxConfig;
  static merge(base: PartialVolouxConfig, override: PartialVolouxConfig): PartialVolouxConfig;
  static merge(
    base: VolouxConfig | PartialVolouxConfig,
    override: PartialVolouxConfig,
  ): VolouxConfig | PartialVolouxConfig {
    if (ConfigController.#isFullConfig(base)) {
      return {
        ...(base.$schema === undefined ? {} : { $schema: base.$schema }),
        version: "1.0",
        preset: override.preset ?? base.preset,
        palette: {
          brand: override.palette?.brand ?? base.palette.brand,
          neutral: override.palette?.neutral ?? base.palette.neutral,
        },
        typography: {
          fontFamily: {
            sans: override.typography?.fontFamily?.sans ?? base.typography.fontFamily.sans,
          },
          baseSize: override.typography?.baseSize ?? base.typography.baseSize,
        },
        geometry: {
          spacingUnit: override.geometry?.spacingUnit ?? base.geometry.spacingUnit,
          radiusBase: override.geometry?.radiusBase ?? base.geometry.radiusBase,
        },
        color: ConfigController.#deepMerge(base.color, override.color),
        surface: ConfigController.#deepMerge(base.surface, override.surface),
        typographyScale: ConfigController.#deepMerge(
          base.typographyScale,
          override.typographyScale,
        ),
        geometryScale: ConfigController.#deepMerge(base.geometryScale, override.geometryScale),
        motion: ConfigController.#deepMerge(base.motion, override.motion),
        interaction: ConfigController.#deepMerge(base.interaction, override.interaction),
        layout: ConfigController.#deepMerge(base.layout, override.layout),
        icons: ConfigController.#deepMerge(base.icons, override.icons),
        defaults: ConfigController.#deepMerge(base.defaults, override.defaults),
      };
    }

    return {
      preset: override.preset ?? base.preset,
      palette: ConfigController.#deepMerge(base.palette, override.palette),
      typography: ConfigController.#deepMerge(base.typography, override.typography),
      geometry: ConfigController.#deepMerge(base.geometry, override.geometry),
      color: ConfigController.#deepMerge(base.color, override.color),
      surface: ConfigController.#deepMerge(base.surface, override.surface),
      typographyScale: ConfigController.#deepMerge(base.typographyScale, override.typographyScale),
      geometryScale: ConfigController.#deepMerge(base.geometryScale, override.geometryScale),
      motion: ConfigController.#deepMerge(base.motion, override.motion),
      interaction: ConfigController.#deepMerge(base.interaction, override.interaction),
      layout: ConfigController.#deepMerge(base.layout, override.layout),
      icons: ConfigController.#deepMerge(base.icons, override.icons),
      defaults: ConfigController.#deepMerge(base.defaults, override.defaults),
    };
  }

  static resolve(
    input?: VolouxConfig | PartialVolouxConfig,
    override?: PartialVolouxConfig,
  ): ResolvedVolouxConfig {
    let baseSource: VolouxConfig;
    if (input === undefined) {
      baseSource = ConfigController.#DEFAULT_BASE_CONFIG;
    } else if (ConfigController.#isFullConfig(input)) {
      baseSource = input;
    } else {
      baseSource = ConfigController.merge(ConfigController.#DEFAULT_BASE_CONFIG, input);
    }
    const source =
      override === undefined ? baseSource : ConfigController.merge(baseSource, override);
    const presetName = source.preset;
    if (!Object.hasOwn(presetDefinitions, presetName)) {
      throw new TypeError(
        `[voloux] Unknown preset ${JSON.stringify(presetName)}. Expected one of: ${validPresets.join(", ")}.`,
      );
    }
    const preset = presetDefinitions[presetName];

    const colorAxis = source.color ?? {};
    const surfaceAxis = source.surface ?? {};
    const typographyScale = source.typographyScale ?? {};
    const geometryScale = source.geometryScale ?? {};
    const motionAxis = source.motion ?? {};
    const interactionAxis = source.interaction ?? {};
    const layoutAxis = source.layout ?? {};
    const iconsAxis = source.icons ?? {};
    const defaultsAxis = source.defaults ?? {};

    const presetType = preset.typography;
    const sansFonts = source.typography.fontFamily.sans;
    const resolvedSans = ConfigController.normalizeFontStack(
      sansFonts.length > 0
        ? sansFonts
        : (presetType?.defaultFontStacks?.sans ?? ["system-ui", "sans-serif"]),
    );
    const requestedMotionProfile = motionAxis.profile ?? preset.motionProfile;
    const motionProfile = Object.hasOwn(defaultMotionProfiles, requestedMotionProfile)
      ? requestedMotionProfile
      : preset.motionProfile;
    const profileDefaults = defaultMotionProfiles[motionProfile];

    const baseRadius = source.geometry.radiusBase;
    const radiusMultiplier = geometryScale.radiusMultiplier ?? preset.radiusMultiplier;
    const effectiveRadius = radiusMultiplier === 0 ? 0 : Math.round(baseRadius * radiusMultiplier);

    return {
      version: "1.0",
      preset: presetName,
      palette: { brand: source.palette.brand, neutral: source.palette.neutral },
      typography: {
        fontFamily: {
          sans: resolvedSans,
          display: ConfigController.normalizeFontStack(
            typographyScale.fontFamily?.display ??
              presetType?.defaultFontStacks?.display ??
              resolvedSans,
          ),
          serif: ConfigController.normalizeFontStack(
            typographyScale.fontFamily?.serif ??
              presetType?.defaultFontStacks?.serif ?? ["Georgia", "serif"],
          ),
          mono: ConfigController.normalizeFontStack(
            typographyScale.fontFamily?.mono ??
              presetType?.defaultFontStacks?.mono ?? [
                "ui-monospace",
                "SFMono-Regular",
                "monospace",
              ],
          ),
        },
        roles: {
          body: typographyScale.roles?.body ?? presetType?.bodyRole ?? "sans",
          heading: typographyScale.roles?.heading ?? presetType?.headingRole ?? "sans",
          ui: typographyScale.roles?.ui ?? presetType?.uiRole ?? "sans",
          quote: typographyScale.roles?.quote ?? presetType?.quoteRole ?? "serif",
        },
        baseSize: source.typography.baseSize,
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
        overlineTransform: typographyScale.overlineTransform ?? "uppercase",
        tabularNumerals: typographyScale.tabularNumerals ?? true,
        opticalSizing: typographyScale.opticalSizing ?? true,
        maxFontScale: typographyScale.maxFontScale ?? 2,
        preventWeightShift: typographyScale.preventWeightShift ?? true,
        textWrapHeadings: typographyScale.textWrapHeadings ?? "balance",
        textWrapBody: typographyScale.textWrapBody ?? "pretty",
      },
      geometry: {
        spacingUnit: source.geometry.spacingUnit,
        radiusBase: effectiveRadius,
        radiusMultiplier,
        density: geometryScale.density ?? "comfortable",
        concentricRadius: geometryScale.concentricRadius ?? true,
        concentricRadiusFloor: geometryScale.concentricRadiusFloor ?? 4,
        opticalIconPadding: geometryScale.opticalIconPadding ?? true,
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
        borderStrong: { light: colorAxis.borderStrong?.light, dark: colorAxis.borderStrong?.dark },
        focusRing: { light: colorAxis.focusRing?.light, dark: colorAxis.focusRing?.dark },
        scrim: { light: colorAxis.scrim?.light, dark: colorAxis.scrim?.dark },
        preserveBrandSeed: colorAxis.preserveBrandSeed ?? false,
        chromaScale: colorAxis.chromaScale ?? preset.color.chromaScale,
        wideGamut: colorAxis.wideGamut ?? true,
        respectSystemContrast: colorAxis.respectSystemContrast ?? true,
        hueTintedNeutrals: colorAxis.hueTintedNeutrals ?? true,
      },
      surface: {
        material: surfaceAxis.material ?? preset.surface.material,
        translucency: {
          opacity: surfaceAxis.translucency?.opacity ?? preset.surface.translucency.opacity,
          blur: surfaceAxis.translucency?.blur ?? preset.surface.translucency.blur,
          saturation:
            surfaceAxis.translucency?.saturation ?? preset.surface.translucency.saturation,
          tintStrength:
            surfaceAxis.translucency?.tintStrength ?? preset.surface.translucency.tintStrength,
        },
        refraction: {
          specularIntensity:
            surfaceAxis.refraction?.specularIntensity ??
            preset.surface.refraction.specularIntensity,
          fresnelEdge: surfaceAxis.refraction?.fresnelEdge ?? preset.surface.refraction.fresnelEdge,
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
        atomicThemeSwitch: motionAxis.atomicThemeSwitch ?? true,
        pauseOffscreenAnimations: motionAxis.pauseOffscreenAnimations ?? true,
      },
      interaction: {
        press: {
          scale: interactionAxis.press?.scale ?? preset.interaction.press.scale,
          opacity: interactionAxis.press?.opacity ?? preset.interaction.press.opacity,
          effect: interactionAxis.press?.effect ?? preset.interaction.press.effect,
          dragSlopPx: interactionAxis.press?.dragSlopPx ?? 6,
          touchSyntheticMouseDelayMs: interactionAxis.press?.touchSyntheticMouseDelayMs ?? 500,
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
        disabledOpacity: interactionAxis.disabledOpacity ?? 0.5,
        haptics: interactionAxis.haptics ?? "standard",
        audio: interactionAxis.audio ?? "none",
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
        menuOpenOnPointerDown: interactionAxis.menuOpenOnPointerDown ?? true,
        overlayOutsidePressMode: interactionAxis.overlayOutsidePressMode ?? "pass-through",
        shortcuts: {
          enabled: interactionAxis.shortcuts?.enabled ?? true,
          chordTimeoutMs: interactionAxis.shortcuts?.chordTimeoutMs ?? 800,
        },
        diagnostics: interactionAxis.diagnostics ?? true,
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
        cssLayer: layoutAxis.cssLayer ?? "voloux",
        topLayer: layoutAxis.topLayer ?? true,
        anchorPositioning: layoutAxis.anchorPositioning ?? "hybrid",
        containerQueries: layoutAxis.containerQueries ?? true,
      },
      icons: {
        strokeWidth: iconsAxis.strokeWidth ?? preset.icons?.strokeWidth ?? 1.75,
        lineCap: iconsAxis.lineCap ?? preset.icons?.lineCap ?? "round",
        opticalWeightMatch: iconsAxis.opticalWeightMatch ?? true,
        defaultSize: iconsAxis.defaultSize ?? 20,
        autoMirrorDirectionalIcons: iconsAxis.autoMirrorDirectionalIcons ?? true,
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
          fill: defaultsAxis.input?.fill ?? "recessed",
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
        chip: { shape: defaultsAxis.chip?.shape ?? "pill" },
        link: {
          tone: defaultsAxis.link?.tone ?? "brand",
          underline: defaultsAxis.link?.underline ?? "hover",
        },
        tabs: { variant: defaultsAxis.tabs?.variant ?? "underline" },
        avatar: { shape: defaultsAxis.avatar?.shape ?? "circle" },
        sheet: {
          backdropBlur: defaultsAxis.sheet?.backdropBlur ?? preset.defaults.sheet.backdropBlur,
        },
        toast: {
          position: defaultsAxis.toast?.position ?? "bottom-end",
          stacked: defaultsAxis.toast?.stacked ?? false,
          hotkey: defaultsAxis.toast?.hotkey ?? "F6",
        },
        switch: { shape: defaultsAxis.switch?.shape ?? "pill" },
        date: {
          firstDayOfWeek: defaultsAxis.date?.firstDayOfWeek ?? 0,
          segmented: defaultsAxis.date?.segmented ?? false,
          calendar: defaultsAxis.date?.calendar ?? "gregory",
          timeZone: defaultsAxis.date?.timeZone,
        },
        tooltip: {
          warmupDelayMs: defaultsAxis.tooltip?.warmupDelayMs ?? 400,
          cooldownMs: defaultsAxis.tooltip?.cooldownMs ?? 300,
        },
        select: { nativeProgressive: defaultsAxis.select?.nativeProgressive ?? false },
        formField: { validationMode: defaultsAxis.formField?.validationMode ?? "onBlur" },
        tokens: {
          buttonBg: defaultsAxis.tokens?.buttonBg,
          buttonRadius: defaultsAxis.tokens?.buttonRadius,
          cardBg: defaultsAxis.tokens?.cardBg,
          cardRadius: defaultsAxis.tokens?.cardRadius,
          inputBg: defaultsAxis.tokens?.inputBg,
          inputRadius: defaultsAxis.tokens?.inputRadius,
          modalRadius: defaultsAxis.tokens?.modalRadius,
          popoverRadius: defaultsAxis.tokens?.popoverRadius,
          toastRadius: defaultsAxis.tokens?.toastRadius,
        },
      },
    };
  }

  static generateJsonSchema(): Record<string, unknown> {
    return ConfigController.#schemaModel.generateJsonSchema();
  }

  static isValidColorInput(value: unknown): value is ColorInput {
    return ConfigSchemaModel.isValidColorInput(value);
  }

  /**
   * Normalizes a font-family stack so that joining it with `", "` always yields a valid CSS
   * `font-family` value. Family names that are not a sequence of CSS identifiers (for example
   * `Source Sans 3` or `Exo 2`, whose numeric tokens invalidate the whole declaration when left
   * unquoted) are wrapped in double quotes. Generic keywords, already-quoted names, and functional
   * values such as `var(--font-inter)` pass through untouched, and entries that contain a whole
   * comma-separated stack are split into individual families.
   */
  static normalizeFontStack(value: string | readonly string[]): readonly string[] {
    const stack = typeof value === "string" ? [value] : value;
    const families: string[] = [];
    for (const entry of stack) {
      for (const part of ConfigController.#splitOutsideQuotes(entry)) {
        const family = ConfigController.#normalizeFamilyName(part);
        if (family !== "" && !families.includes(family)) {
          families.push(family);
        }
      }
    }
    return families;
  }

  static #isValidatedConfig(input: unknown, issueCount: number): input is VolouxConfig {
    return issueCount === 0 && typeof input === "object" && input !== null;
  }

  static #isFullConfig(config: VolouxConfig | PartialVolouxConfig): config is VolouxConfig {
    return "version" in config;
  }

  static #isPlainObject(value: unknown): value is Readonly<Record<string, unknown>> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }

  static #deepMerge<T extends object>(
    base: T | undefined,
    override: T | undefined,
  ): Partial<T> | undefined {
    if (base === undefined && override === undefined) {
      return undefined;
    }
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
        if (ConfigController.#isPlainObject(existing) && ConfigController.#isPlainObject(value)) {
          Object.assign(result, { [key]: ConfigController.#deepMerge(existing, value) });
        } else {
          Object.assign(result, { [key]: value });
        }
      }
    }
    return result;
  }

  static #splitOutsideQuotes(entry: string): readonly string[] {
    const parts: string[] = [];
    let current = "";
    let quote: string | null = null;
    let depth = 0;
    for (const char of entry) {
      if (quote !== null) {
        if (char === quote) {
          quote = null;
        }
        current += char;
      } else if (char === '"' || char === "'") {
        quote = char;
        current += char;
      } else if (char === "(") {
        depth += 1;
        current += char;
      } else if (char === ")") {
        depth = Math.max(0, depth - 1);
        current += char;
      } else if (char === "," && depth === 0) {
        parts.push(current);
        current = "";
      } else {
        current += char;
      }
    }
    parts.push(current);
    return parts;
  }

  static #isQuoted(name: string): boolean {
    const first = name.charAt(0);
    return name.length >= 2 && (first === '"' || first === "'") && name.endsWith(first);
  }

  static #normalizeFamilyName(rawName: string): string {
    const name = rawName.trim().replaceAll(/\s+/gu, " ");
    if (name === "" || ConfigController.#isQuoted(name) || name.includes("(")) {
      return name;
    }
    const isIdentifierSequence = name
      .split(" ")
      .every((token) => ConfigController.#CSS_IDENTIFIER.test(token));
    if (isIdentifierSequence) {
      return name;
    }
    return `"${name.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;
  }
}
