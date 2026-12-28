import { ConfigController } from "@voloux/ui/config";
import { BaseModel } from "@voloux/ui/core";

import type {
  ConfigSchemaNode,
  ResolvedVolouxConfig,
  VolouxConfig,
  VolouxPreset,
} from "@voloux/ui/config";
import type { CompiledTokenSet, ContrastAuditEntry } from "@voloux/ui/tokens";

import type { BuilderBackdropMode } from "../types/builder_backdrop_mode.ts";
import type { BuilderConfigState } from "../types/builder_config_state.ts";
import type { BuilderImportStatus } from "../types/builder_import_status.ts";
import type { BuilderViewportMode } from "../types/builder_viewport_mode.ts";
import type { ImportedConfigResult } from "../types/imported_config_result.ts";

export class BuilderConfigModel extends BaseModel<BuilderConfigState> {
  static readonly STORAGE_KEY = "voloux.ui-builder.config.v1";

  static isBackdropMode(value: unknown): value is BuilderBackdropMode {
    return value === "auto" || value === "canvas" || value === "ambient-mesh";
  }

  static isViewportMode(value: unknown): value is BuilderViewportMode {
    return value === "full" || value === "desktop" || value === "tablet" || value === "mobile";
  }

  static collectSchemaLeafPaths(node: ConfigSchemaNode, prefix = ""): readonly string[] {
    if (node.kind === "object") {
      const paths: string[] = [];
      for (const [key, child] of Object.entries(node.properties)) {
        const nextPrefix = prefix.length > 0 ? `${prefix}.${key}` : key;
        paths.push(...BuilderConfigModel.collectSchemaLeafPaths(child, nextPrefix));
      }
      return paths;
    }
    return prefix.length > 0 ? [prefix] : [];
  }

  static getPathValue(source: unknown, path: string): unknown {
    const segments = path.split(".");
    let cursor: unknown = source;
    for (const segment of segments) {
      if (!BuilderConfigModel.#isPlainObject(cursor) || !Object.hasOwn(cursor, segment)) {
        return undefined;
      }
      cursor = cursor[segment];
    }
    return cursor;
  }

  static setPathValue(config: VolouxConfig, path: string, value: unknown): VolouxConfig {
    const segments = path.split(".");
    const baseRecord: Record<string, unknown> = { ...config };

    // Spring objects require all three properties (`stiffness`, `damping`, `mass`), so hydrate
    // sibling values from the active resolved config when editing any single spring field.
    if (
      segments.length === 4 &&
      segments[0] === "motion" &&
      segments[1] === "springs" &&
      segments[2] !== undefined &&
      BuilderConfigModel.#isSpringTier(segments[2]) &&
      segments[3] !== undefined &&
      BuilderConfigModel.#isSpringProp(segments[3]) &&
      typeof value === "number"
    ) {
      const resolvedSpring = ConfigController.resolve(config).motion.springs[segments[2]];
      const fullSpring = { ...resolvedSpring, [segments[3]]: value };
      const updated = BuilderConfigModel.#setNested(
        baseRecord,
        ["motion", "springs", segments[2]],
        0,
        fullSpring,
      );
      return BuilderConfigModel.#isValidatedVolouxConfig(updated) ? updated : config;
    }

    const updated = BuilderConfigModel.#setNested(baseRecord, segments, 0, value);
    return BuilderConfigModel.#isValidatedVolouxConfig(updated) ? updated : config;
  }

  static unsetPathValue(config: VolouxConfig, path: string): VolouxConfig {
    const segments = path.split(".");
    const baseRecord: Record<string, unknown> = { ...config };
    const updated = BuilderConfigModel.#unsetNested(baseRecord, segments, 0);
    return BuilderConfigModel.#isValidatedVolouxConfig(updated) ? updated : config;
  }

  static applyPreset(current: VolouxConfig, nextPreset: VolouxPreset): VolouxConfig {
    const preservedColor: NonNullable<VolouxConfig["color"]> = {
      ...(current.color?.scheme !== undefined ? { scheme: current.color.scheme } : {}),
      ...(current.color?.semantic !== undefined ? { semantic: current.color.semantic } : {}),
      ...(current.color?.preserveBrandSeed !== undefined
        ? { preserveBrandSeed: current.color.preserveBrandSeed }
        : {}),
    };

    const preservedGeometryScale: NonNullable<VolouxConfig["geometryScale"]> =
      current.geometryScale?.density !== undefined
        ? { density: current.geometryScale.density }
        : {};

    const preservedLayout: NonNullable<VolouxConfig["layout"]> =
      current.layout?.direction !== undefined ? { direction: current.layout.direction } : {};

    return {
      ...(current.$schema !== undefined ? { $schema: current.$schema } : {}),
      version: "1.0",
      preset: nextPreset,
      palette: { brand: current.palette.brand, neutral: current.palette.neutral },
      typography: {
        fontFamily: { sans: [...current.typography.fontFamily.sans] },
        baseSize: current.typography.baseSize,
      },
      geometry: {
        spacingUnit: current.geometry.spacingUnit,
        radiusBase: current.geometry.radiusBase,
      },
      ...(Object.keys(preservedColor).length > 0 ? { color: preservedColor } : {}),
      ...(Object.keys(preservedGeometryScale).length > 0
        ? { geometryScale: preservedGeometryScale }
        : {}),
      ...(Object.keys(preservedLayout).length > 0 ? { layout: preservedLayout } : {}),
    };
  }

  static materializeFullConfig(
    resolved: ResolvedVolouxConfig,
    sourceRadiusBase: number,
  ): VolouxConfig {
    const semanticEntries: Record<string, string> = {};
    for (const [key, value] of Object.entries(resolved.color.semantic)) {
      if (value !== undefined) {
        semanticEntries[key] = value;
      }
    }

    const canvasPair = BuilderConfigModel.#compactSchemePair(resolved.color.canvas);
    const brandPair = BuilderConfigModel.#compactSchemePair(resolved.color.brand);
    const surfacePair = BuilderConfigModel.#compactSchemePair(resolved.color.surface);
    const surfaceRecessedPair = BuilderConfigModel.#compactSchemePair(
      resolved.color.surfaceRecessed,
    );
    const foregroundPair = BuilderConfigModel.#compactSchemePair(resolved.color.foreground);
    const foregroundMutedPair = BuilderConfigModel.#compactSchemePair(
      resolved.color.foregroundMuted,
    );
    const borderPair = BuilderConfigModel.#compactSchemePair(resolved.color.border);
    const borderStrongPair = BuilderConfigModel.#compactSchemePair(resolved.color.borderStrong);

    return {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: resolved.preset,
      palette: { brand: resolved.palette.brand, neutral: resolved.palette.neutral },
      typography: {
        fontFamily: { sans: [...resolved.typography.fontFamily.sans] },
        baseSize: resolved.typography.baseSize,
      },
      geometry: {
        spacingUnit: resolved.geometry.spacingUnit,
        radiusBase: Math.max(0, Math.min(9999, Math.round(sourceRadiusBase))),
      },
      color: {
        scheme: resolved.color.scheme,
        contrast: resolved.color.contrast,
        darkModel: resolved.color.darkModel,
        ...(Object.keys(semanticEntries).length > 0 ? { semantic: semanticEntries } : {}),
        ...(canvasPair !== undefined ? { canvas: canvasPair } : {}),
        ...(brandPair !== undefined ? { brand: brandPair } : {}),
        ...(surfacePair !== undefined ? { surface: surfacePair } : {}),
        ...(surfaceRecessedPair !== undefined ? { surfaceRecessed: surfaceRecessedPair } : {}),
        ...(foregroundPair !== undefined ? { foreground: foregroundPair } : {}),
        ...(foregroundMutedPair !== undefined ? { foregroundMuted: foregroundMutedPair } : {}),
        ...(borderPair !== undefined ? { border: borderPair } : {}),
        ...(borderStrongPair !== undefined ? { borderStrong: borderStrongPair } : {}),
        preserveBrandSeed: resolved.color.preserveBrandSeed,
        chromaScale: resolved.color.chromaScale,
        wideGamut: resolved.color.wideGamut,
        respectSystemContrast: resolved.color.respectSystemContrast,
        hueTintedNeutrals: resolved.color.hueTintedNeutrals,
      },
      surface: {
        material: resolved.surface.material,
        translucency: { ...resolved.surface.translucency },
        refraction: { ...resolved.surface.refraction },
        border: { ...resolved.surface.border },
        elevation: { ...resolved.surface.elevation },
        texture: { ...resolved.surface.texture },
      },
      typographyScale: {
        fontFamily: {
          display: [...resolved.typography.fontFamily.display],
          serif: [...resolved.typography.fontFamily.serif],
          mono: [...resolved.typography.fontFamily.mono],
        },
        roles: { ...resolved.typography.roles },
        scaleRatio: resolved.typography.scaleRatio,
        weights: { ...resolved.typography.weights },
        lineHeightScale: resolved.typography.lineHeightScale,
        letterSpacingOffset: resolved.typography.letterSpacingOffset,
        ...(resolved.typography.headingLetterSpacing !== undefined
          ? { headingLetterSpacing: resolved.typography.headingLetterSpacing }
          : {}),
        headingTransform: resolved.typography.headingTransform,
        uiTransform: resolved.typography.uiTransform,
        overlineTransform: resolved.typography.overlineTransform,
        tabularNumerals: resolved.typography.tabularNumerals,
        opticalSizing: resolved.typography.opticalSizing,
        maxFontScale: resolved.typography.maxFontScale,
        preventWeightShift: resolved.typography.preventWeightShift,
        textWrapHeadings: resolved.typography.textWrapHeadings,
        textWrapBody: resolved.typography.textWrapBody,
      },
      geometryScale: {
        density: resolved.geometry.density,
        concentricRadius: resolved.geometry.concentricRadius,
        concentricRadiusFloor: resolved.geometry.concentricRadiusFloor,
        opticalIconPadding: resolved.geometry.opticalIconPadding,
        touchTargetMin: resolved.geometry.touchTargetMin,
        controlHeightRatio: resolved.geometry.controlHeightRatio,
        borderRadiusCap: resolved.geometry.borderRadiusCap,
        radiusMultiplier: resolved.geometry.radiusMultiplier,
      },
      motion: {
        profile: resolved.motion.profile,
        durationScale: resolved.motion.durationScale,
        springs: {
          micro: { ...resolved.motion.springs.micro },
          standard: { ...resolved.motion.springs.standard },
          expressive: { ...resolved.motion.springs.expressive },
        },
        easing: {
          enter: [...resolved.motion.easing.enter],
          exit: [...resolved.motion.easing.exit],
          standard: [...resolved.motion.easing.standard],
        },
        reducedMotion: resolved.motion.reducedMotion,
        layoutTransitions: resolved.motion.layoutTransitions,
        atomicThemeSwitch: resolved.motion.atomicThemeSwitch,
        pauseOffscreenAnimations: resolved.motion.pauseOffscreenAnimations,
      },
      interaction: {
        press: { ...resolved.interaction.press },
        hover: { ...resolved.interaction.hover },
        focusRing: { ...resolved.interaction.focusRing },
        haptics: resolved.interaction.haptics,
        audio: resolved.interaction.audio,
        gestures: { ...resolved.interaction.gestures },
        dragAndDrop: { ...resolved.interaction.dragAndDrop },
        resizing: { ...resolved.interaction.resizing },
        scrubbing: { ...resolved.interaction.scrubbing },
        menuOpenOnPointerDown: resolved.interaction.menuOpenOnPointerDown,
        overlayOutsidePressMode: resolved.interaction.overlayOutsidePressMode,
        shortcuts: { ...resolved.interaction.shortcuts },
        diagnostics: resolved.interaction.diagnostics,
      },
      layout: {
        breakpoints: { ...resolved.layout.breakpoints },
        direction: resolved.layout.direction,
        safeArea: resolved.layout.safeArea,
        zIndex: { ...resolved.layout.zIndex },
        scrollbar: resolved.layout.scrollbar,
        adaptivePresentation: resolved.layout.adaptivePresentation,
        cssLayer: resolved.layout.cssLayer,
        topLayer: resolved.layout.topLayer,
        anchorPositioning: resolved.layout.anchorPositioning,
        containerQueries: resolved.layout.containerQueries,
      },
      icons: { ...resolved.icons },
      defaults: {
        button: { ...resolved.defaults.button },
        input: { ...resolved.defaults.input },
        card: { ...resolved.defaults.card },
        badge: { ...resolved.defaults.badge },
        tabs: { ...resolved.defaults.tabs },
        avatar: { ...resolved.defaults.avatar },
        sheet: { ...resolved.defaults.sheet },
        toast: { ...resolved.defaults.toast },
        switch: { ...resolved.defaults.switch },
        date: {
          firstDayOfWeek: resolved.defaults.date.firstDayOfWeek,
          segmented: resolved.defaults.date.segmented,
          calendar: resolved.defaults.date.calendar,
          ...(resolved.defaults.date.timeZone !== undefined
            ? { timeZone: resolved.defaults.date.timeZone }
            : {}),
        },
        tooltip: { ...resolved.defaults.tooltip },
        select: { ...resolved.defaults.select },
        formField: { ...resolved.defaults.formField },
      },
    };
  }

  static parseImportedJson(rawJson: string): ImportedConfigResult {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawJson);
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error ? error.message : "Unable to parse JSON input.",
        issues: [],
      };
    }

    const validation = ConfigController.validate(parsed);
    if (!validation.ok || !BuilderConfigModel.#isValidatedVolouxConfig(parsed)) {
      const first = validation.issues[0];
      return {
        ok: false,
        message:
          first === undefined
            ? "Invalid Voloux configuration."
            : `${first.path.length > 0 ? first.path : "/"}: ${first.message}`,
        issues: validation.issues,
      };
    }

    return { ok: true, config: parsed, resolved: validation.config };
  }

  static #isPlainObject(value: unknown): value is Readonly<Record<string, unknown>> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }

  static #isValidatedVolouxConfig(value: unknown): value is VolouxConfig {
    return (
      BuilderConfigModel.#isPlainObject(value) &&
      ConfigController.collectIssues(value, "full").length === 0
    );
  }

  static #isSpringTier(segment: string): segment is "micro" | "standard" | "expressive" {
    return segment === "micro" || segment === "standard" || segment === "expressive";
  }

  static #isSpringProp(segment: string): segment is "stiffness" | "damping" | "mass" {
    return segment === "stiffness" || segment === "damping" || segment === "mass";
  }

  static #compactSchemePair(pair: {
    readonly light?: string | undefined;
    readonly dark?: string | undefined;
  }): { readonly light?: string | undefined; readonly dark?: string | undefined } | undefined {
    const result: { light?: string; dark?: string } = {};
    if (pair.light !== undefined) {
      result.light = pair.light;
    }
    if (pair.dark !== undefined) {
      result.dark = pair.dark;
    }
    return Object.keys(result).length > 0 ? result : undefined;
  }

  static #setNested(
    target: Readonly<Record<string, unknown>>,
    segments: readonly string[],
    index: number,
    value: unknown,
  ): Record<string, unknown> {
    const key = segments[index];
    if (key === undefined) {
      return { ...target };
    }
    if (index === segments.length - 1) {
      return { ...target, [key]: value };
    }
    const existing = target[key];
    const nextBranch = BuilderConfigModel.#isPlainObject(existing) ? existing : {};
    return {
      ...target,
      [key]: BuilderConfigModel.#setNested(nextBranch, segments, index + 1, value),
    };
  }

  static #unsetNested(
    target: Readonly<Record<string, unknown>>,
    segments: readonly string[],
    index: number,
  ): Record<string, unknown> {
    const key = segments[index];
    if (key === undefined || !Object.hasOwn(target, key)) {
      return { ...target };
    }
    const next: Record<string, unknown> = {};
    for (const [entryKey, entryValue] of Object.entries(target)) {
      if (entryKey !== key) {
        next[entryKey] = entryValue;
        continue;
      }
      if (index === segments.length - 1) {
        continue;
      }
      if (BuilderConfigModel.#isPlainObject(entryValue)) {
        const pruned = BuilderConfigModel.#unsetNested(entryValue, segments, index + 1);
        if (Object.keys(pruned).length > 0) {
          next[entryKey] = pruned;
        }
      } else {
        next[entryKey] = entryValue;
      }
    }
    return next;
  }

  setBackdropMode(backdropMode: BuilderBackdropMode): void {
    this.updateState((prev) =>
      prev.backdropMode === backdropMode ? prev : { ...prev, backdropMode },
    );
  }

  setViewportMode(viewportMode: BuilderViewportMode): void {
    this.updateState((prev) =>
      prev.viewportMode === viewportMode ? prev : { ...prev, viewportMode },
    );
  }

  setImportStatus(importStatus: BuilderImportStatus | undefined): void {
    this.updateState((prev) =>
      prev.importStatus === importStatus ? prev : { ...prev, importStatus },
    );
  }

  replaceSnapshot(next: BuilderConfigState): void {
    this.setState(next);
  }

  updateConfigSnapshot(
    config: VolouxConfig,
    resolvedConfig: ResolvedVolouxConfig,
    compiledTokens: CompiledTokenSet,
    auditEntries: readonly ContrastAuditEntry[],
    activeBrandId: string | undefined,
    importStatus: BuilderImportStatus | undefined,
  ): void {
    const failedAuditCount = auditEntries.filter((entry) => !entry.passed).length;
    this.updateState((prev) => ({
      ...prev,
      config,
      resolvedConfig,
      compiledTokens,
      auditEntries,
      failedAuditCount,
      activeBrandId,
      importStatus,
    }));
  }
}
