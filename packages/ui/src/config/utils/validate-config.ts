import { validPresets } from "../constants/valid-presets.js";
import { isValidColorInput } from "./is-valid-color-input.js";
import { resolveConfig } from "./resolve-config.js";

import type { ConfigValidationIssue } from "../types/config-validation-issue.js";
import type { ConfigValidationResult } from "../types/config-validation-result.js";
import type { VolouxConfig } from "../types/voloux-config.js";
import type { VolouxPreset } from "../types/voloux-preset.js";

const VALID_SURFACE_MATERIALS = new Set<string>([
  "matte",
  "frosted",
  "liquid-glass",
  "metallic",
  "paper",
  "clay",
  "crt-matte",
]);

const VALID_BORDER_STYLES = new Set<string>([
  "solid",
  "hairline",
  "inner-glow",
  "gradient-rim",
  "top-highlight",
  "neon-edge",
  "bevel",
  "none",
]);

const VALID_BORDER_COLOR_MODES = new Set<string>(["subtle", "strong", "foreground", "tone"]);

const VALID_ELEVATION_MODELS = new Set<string>([
  "none",
  "layered-shadow",
  "ambient-glow",
  "neumorphic-dual",
  "hard-offset",
  "clay-puff",
  "bevel-tactile",
  "neon-glow",
  "bottom-lip",
]);

const VALID_SHADOW_TINTS = new Set<string>(["neutral", "tone", "foreground", "brand"]);

const VALID_TYPOGRAPHY_ROLES = new Set<string>(["sans", "display", "serif", "mono"]);

const VALID_TEXT_TRANSFORMS = new Set<string>(["none", "uppercase"]);

const VALID_EMPHASIS_VALUES = new Set<string>(["solid", "soft", "outline", "ghost", "glass"]);

const VALID_CONTROL_SHAPES = new Set<string>(["rounded", "pill", "sharp"]);

const VALID_BUTTON_FONT_WEIGHTS = new Set<string>(["medium", "semibold", "bold"]);

const VALID_CARD_EMPHASIS = new Set<string>(["soft", "outline", "glass"]);

const VALID_CARD_TIERS = new Set<string>(["base", "raised", "recessed"]);

const VALID_CARD_RADII = new Set<string>(["none", "xs", "sm", "md", "lg", "xl"]);

const VALID_BADGE_EMPHASIS = new Set<string>(["solid", "soft", "outline"]);

const VALID_BADGE_SHAPES = new Set<string>(["pill", "rounded", "sharp"]);

const VALID_SWITCH_SHAPES = new Set<string>(["pill", "rounded", "sharp"]);

const VALID_TABS_VARIANTS = new Set<string>(["underline", "pill", "segmented", "glass"]);

const VALID_AVATAR_SHAPES = new Set<string>(["circle", "rounded", "square"]);

const VALID_DROP_PREVIEW_STYLES = new Set<string>(["line", "ghost", "slot"]);

const ALLOWED_ROOT_KEYS = new Set<string>([
  "$schema",
  "version",
  "preset",
  "palette",
  "typography",
  "geometry",
  "color",
  "surface",
  "typographyScale",
  "geometryScale",
  "motion",
  "interaction",
  "layout",
  "icons",
  "defaults",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isVolouxPreset(value: unknown): value is VolouxPreset {
  return typeof value === "string" && validPresets.some((preset) => preset === value);
}

function isVolouxConfigShape(
  value: Record<string, unknown>,
): value is Record<string, unknown> & VolouxConfig {
  return (
    value.version === "1.0" &&
    isVolouxPreset(value.preset) &&
    isRecord(value.palette) &&
    isRecord(value.typography) &&
    isRecord(value.geometry)
  );
}

function checkNumberRange(
  value: unknown,
  path: string,
  min: number,
  max: number,
  issues: ConfigValidationIssue[],
): void {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
    issues.push({ path, message: `Expected a finite number between ${min} and ${max}.` });
  }
}

function checkOptionalColor(value: unknown, path: string, issues: ConfigValidationIssue[]): void {
  if (value === undefined) {
    return;
  }
  if (typeof value !== "string" || !isValidColorInput(value)) {
    issues.push({ path, message: "Expected a valid hex, rgb(), hsl(), or oklch() color string." });
  }
}

function checkOptionalNumberRange(
  value: unknown,
  path: string,
  min: number,
  max: number,
  issues: ConfigValidationIssue[],
): void {
  if (value !== undefined) {
    checkNumberRange(value, path, min, max, issues);
  }
}

function checkOptionalEnum(
  value: unknown,
  validSet: ReadonlySet<string>,
  path: string,
  propertyLabel: string,
  issues: ConfigValidationIssue[],
): void {
  if (value !== undefined && (typeof value !== "string" || !validSet.has(value))) {
    issues.push({
      path,
      message: `Optional property "${propertyLabel}" must be one of: ${[...validSet].join(", ")}.`,
    });
  }
}

function checkOptionalSchemeColorPair(
  value: unknown,
  path: string,
  propertyLabel: string,
  issues: ConfigValidationIssue[],
): void {
  if (value === undefined) {
    return;
  }
  if (!isRecord(value)) {
    issues.push({ path, message: `Optional property "${propertyLabel}" must be an object.` });
    return;
  }
  checkOptionalColor(value.light, `${path}/light`, issues);
  checkOptionalColor(value.dark, `${path}/dark`, issues);
}

function validateTypographyScaleAxis(
  typographyScale: unknown,
  issues: ConfigValidationIssue[],
): void {
  if (!isRecord(typographyScale)) {
    issues.push({
      path: "/typographyScale",
      message: 'Optional property "typographyScale" must be an object.',
    });
    return;
  }
  if (typographyScale.roles !== undefined) {
    if (!isRecord(typographyScale.roles)) {
      issues.push({
        path: "/typographyScale/roles",
        message: 'Optional property "typographyScale.roles" must be an object.',
      });
    } else {
      checkOptionalEnum(
        typographyScale.roles.body,
        VALID_TYPOGRAPHY_ROLES,
        "/typographyScale/roles/body",
        "typographyScale.roles.body",
        issues,
      );
      checkOptionalEnum(
        typographyScale.roles.heading,
        VALID_TYPOGRAPHY_ROLES,
        "/typographyScale/roles/heading",
        "typographyScale.roles.heading",
        issues,
      );
      checkOptionalEnum(
        typographyScale.roles.ui,
        VALID_TYPOGRAPHY_ROLES,
        "/typographyScale/roles/ui",
        "typographyScale.roles.ui",
        issues,
      );
    }
  }
  checkOptionalNumberRange(
    typographyScale.headingLetterSpacing,
    "/typographyScale/headingLetterSpacing",
    -0.1,
    0.2,
    issues,
  );
  checkOptionalEnum(
    typographyScale.headingTransform,
    VALID_TEXT_TRANSFORMS,
    "/typographyScale/headingTransform",
    "typographyScale.headingTransform",
    issues,
  );
  checkOptionalEnum(
    typographyScale.uiTransform,
    VALID_TEXT_TRANSFORMS,
    "/typographyScale/uiTransform",
    "typographyScale.uiTransform",
    issues,
  );
}

function validateGeometryScaleAxis(geometryScale: unknown, issues: ConfigValidationIssue[]): void {
  if (!isRecord(geometryScale)) {
    issues.push({
      path: "/geometryScale",
      message: 'Optional property "geometryScale" must be an object.',
    });
    return;
  }
  checkOptionalNumberRange(
    geometryScale.radiusMultiplier,
    "/geometryScale/radiusMultiplier",
    0,
    3,
    issues,
  );
}

function validateDefaultsAxis(defaults: unknown, issues: ConfigValidationIssue[]): void {
  if (!isRecord(defaults)) {
    issues.push({ path: "/defaults", message: 'Optional property "defaults" must be an object.' });
    return;
  }
  if (defaults.button !== undefined) {
    if (!isRecord(defaults.button)) {
      issues.push({
        path: "/defaults/button",
        message: 'Optional property "defaults.button" must be an object.',
      });
    } else {
      checkOptionalEnum(
        defaults.button.emphasis,
        VALID_EMPHASIS_VALUES,
        "/defaults/button/emphasis",
        "defaults.button.emphasis",
        issues,
      );
      checkOptionalEnum(
        defaults.button.shape,
        VALID_CONTROL_SHAPES,
        "/defaults/button/shape",
        "defaults.button.shape",
        issues,
      );
      checkOptionalEnum(
        defaults.button.fontWeight,
        VALID_BUTTON_FONT_WEIGHTS,
        "/defaults/button/fontWeight",
        "defaults.button.fontWeight",
        issues,
      );
      checkOptionalEnum(
        defaults.button.textTransform,
        VALID_TEXT_TRANSFORMS,
        "/defaults/button/textTransform",
        "defaults.button.textTransform",
        issues,
      );
    }
  }
  if (defaults.input !== undefined) {
    if (!isRecord(defaults.input)) {
      issues.push({
        path: "/defaults/input",
        message: 'Optional property "defaults.input" must be an object.',
      });
    } else {
      checkOptionalEnum(
        defaults.input.emphasis,
        VALID_EMPHASIS_VALUES,
        "/defaults/input/emphasis",
        "defaults.input.emphasis",
        issues,
      );
      checkOptionalEnum(
        defaults.input.shape,
        VALID_CONTROL_SHAPES,
        "/defaults/input/shape",
        "defaults.input.shape",
        issues,
      );
      if (
        defaults.input.borderless !== undefined &&
        typeof defaults.input.borderless !== "boolean"
      ) {
        issues.push({
          path: "/defaults/input/borderless",
          message: 'Optional property "defaults.input.borderless" must be a boolean.',
        });
      }
    }
  }
  if (defaults.card !== undefined) {
    if (!isRecord(defaults.card)) {
      issues.push({
        path: "/defaults/card",
        message: 'Optional property "defaults.card" must be an object.',
      });
    } else {
      checkOptionalEnum(
        defaults.card.emphasis,
        VALID_CARD_EMPHASIS,
        "/defaults/card/emphasis",
        "defaults.card.emphasis",
        issues,
      );
      checkOptionalEnum(
        defaults.card.tier,
        VALID_CARD_TIERS,
        "/defaults/card/tier",
        "defaults.card.tier",
        issues,
      );
      checkOptionalEnum(
        defaults.card.radius,
        VALID_CARD_RADII,
        "/defaults/card/radius",
        "defaults.card.radius",
        issues,
      );
    }
  }
  if (defaults.badge !== undefined) {
    if (!isRecord(defaults.badge)) {
      issues.push({
        path: "/defaults/badge",
        message: 'Optional property "defaults.badge" must be an object.',
      });
    } else {
      checkOptionalEnum(
        defaults.badge.emphasis,
        VALID_BADGE_EMPHASIS,
        "/defaults/badge/emphasis",
        "defaults.badge.emphasis",
        issues,
      );
      checkOptionalEnum(
        defaults.badge.shape,
        VALID_BADGE_SHAPES,
        "/defaults/badge/shape",
        "defaults.badge.shape",
        issues,
      );
      checkOptionalEnum(
        defaults.badge.textTransform,
        VALID_TEXT_TRANSFORMS,
        "/defaults/badge/textTransform",
        "defaults.badge.textTransform",
        issues,
      );
    }
  }
  if (defaults.tabs !== undefined) {
    if (!isRecord(defaults.tabs)) {
      issues.push({
        path: "/defaults/tabs",
        message: 'Optional property "defaults.tabs" must be an object.',
      });
    } else {
      checkOptionalEnum(
        defaults.tabs.variant,
        VALID_TABS_VARIANTS,
        "/defaults/tabs/variant",
        "defaults.tabs.variant",
        issues,
      );
    }
  }
  if (defaults.avatar !== undefined) {
    if (!isRecord(defaults.avatar)) {
      issues.push({
        path: "/defaults/avatar",
        message: 'Optional property "defaults.avatar" must be an object.',
      });
    } else {
      checkOptionalEnum(
        defaults.avatar.shape,
        VALID_AVATAR_SHAPES,
        "/defaults/avatar/shape",
        "defaults.avatar.shape",
        issues,
      );
    }
  }
  if (defaults.switch !== undefined) {
    if (!isRecord(defaults.switch)) {
      issues.push({
        path: "/defaults/switch",
        message: 'Optional property "defaults.switch" must be an object.',
      });
    } else {
      checkOptionalEnum(
        defaults.switch.shape,
        VALID_SWITCH_SHAPES,
        "/defaults/switch/shape",
        "defaults.switch.shape",
        issues,
      );
    }
  }
}

function validateInteractionAxis(interaction: unknown, issues: ConfigValidationIssue[]): void {
  if (!isRecord(interaction)) {
    issues.push({
      path: "/interaction",
      message: 'Optional property "interaction" must be an object.',
    });
    return;
  }

  if (interaction.gestures !== undefined) {
    if (!isRecord(interaction.gestures)) {
      issues.push({
        path: "/interaction/gestures",
        message: 'Optional property "interaction.gestures" must be an object.',
      });
    } else {
      checkOptionalNumberRange(
        interaction.gestures.swipeThresholdPx,
        "/interaction/gestures/swipeThresholdPx",
        16,
        240,
        issues,
      );
      checkOptionalNumberRange(
        interaction.gestures.swipeVelocityPxPerSec,
        "/interaction/gestures/swipeVelocityPxPerSec",
        100,
        2000,
        issues,
      );
      checkOptionalNumberRange(
        interaction.gestures.longPressDelayMs,
        "/interaction/gestures/longPressDelayMs",
        200,
        1500,
        issues,
      );
      checkOptionalNumberRange(
        interaction.gestures.doubleTapWindowMs,
        "/interaction/gestures/doubleTapWindowMs",
        150,
        600,
        issues,
      );
    }
  }

  if (interaction.dragAndDrop !== undefined) {
    if (!isRecord(interaction.dragAndDrop)) {
      issues.push({
        path: "/interaction/dragAndDrop",
        message: 'Optional property "interaction.dragAndDrop" must be an object.',
      });
    } else {
      checkOptionalNumberRange(
        interaction.dragAndDrop.activationDistancePx,
        "/interaction/dragAndDrop/activationDistancePx",
        0,
        32,
        issues,
      );
      checkOptionalNumberRange(
        interaction.dragAndDrop.autoScrollEdgePx,
        "/interaction/dragAndDrop/autoScrollEdgePx",
        0,
        160,
        issues,
      );
      if (
        interaction.dragAndDrop.dropPreviewStyle !== undefined &&
        (typeof interaction.dragAndDrop.dropPreviewStyle !== "string" ||
          !VALID_DROP_PREVIEW_STYLES.has(interaction.dragAndDrop.dropPreviewStyle))
      ) {
        issues.push({
          path: "/interaction/dragAndDrop/dropPreviewStyle",
          message: `Optional property "interaction.dragAndDrop.dropPreviewStyle" must be one of: ${[...VALID_DROP_PREVIEW_STYLES].join(", ")}.`,
        });
      }
    }
  }

  if (interaction.resizing !== undefined) {
    if (!isRecord(interaction.resizing)) {
      issues.push({
        path: "/interaction/resizing",
        message: 'Optional property "interaction.resizing" must be an object.',
      });
    } else {
      checkOptionalNumberRange(
        interaction.resizing.handleHitWidthPx,
        "/interaction/resizing/handleHitWidthPx",
        4,
        24,
        issues,
      );
      checkOptionalNumberRange(
        interaction.resizing.snapToGridPx,
        "/interaction/resizing/snapToGridPx",
        0,
        64,
        issues,
      );
    }
  }

  if (interaction.scrubbing !== undefined) {
    if (!isRecord(interaction.scrubbing)) {
      issues.push({
        path: "/interaction/scrubbing",
        message: 'Optional property "interaction.scrubbing" must be an object.',
      });
    } else {
      checkOptionalNumberRange(
        interaction.scrubbing.sensitivity,
        "/interaction/scrubbing/sensitivity",
        0.25,
        4,
        issues,
      );
      checkOptionalNumberRange(
        interaction.scrubbing.fineMultiplier,
        "/interaction/scrubbing/fineMultiplier",
        0.01,
        1,
        issues,
      );
      checkOptionalNumberRange(
        interaction.scrubbing.coarseMultiplier,
        "/interaction/scrubbing/coarseMultiplier",
        1,
        100,
        issues,
      );
      checkOptionalNumberRange(
        interaction.scrubbing.holdRepeatDelayMs,
        "/interaction/scrubbing/holdRepeatDelayMs",
        150,
        1000,
        issues,
      );
      checkOptionalNumberRange(
        interaction.scrubbing.holdRepeatIntervalMs,
        "/interaction/scrubbing/holdRepeatIntervalMs",
        25,
        300,
        issues,
      );
    }
  }
}

export function validateConfig(input: unknown): ConfigValidationResult {
  const issues: ConfigValidationIssue[] = [];

  if (!isRecord(input)) {
    return {
      ok: false,
      config: null,
      issues: [{ path: "/", message: "Configuration root must be a JSON object." }],
    };
  }

  for (const key of Object.keys(input)) {
    if (!ALLOWED_ROOT_KEYS.has(key)) {
      issues.push({ path: `/${key}`, message: `Unknown configuration property "${key}".` });
    }
  }

  if (input.version !== "1.0") {
    issues.push({ path: "/version", message: 'Required property "version" must be "1.0".' });
  }

  if (!isVolouxPreset(input.preset)) {
    issues.push({
      path: "/preset",
      message: `Required property "preset" must be one of: ${validPresets.join(", ")}.`,
    });
  }

  if (!isRecord(input.palette)) {
    issues.push({ path: "/palette", message: 'Required property "palette" must be an object.' });
  } else {
    if (typeof input.palette.brand !== "string" || !isValidColorInput(input.palette.brand)) {
      issues.push({
        path: "/palette/brand",
        message: 'Required property "palette.brand" must be a valid color string.',
      });
    }
    if (typeof input.palette.neutral !== "string" || !isValidColorInput(input.palette.neutral)) {
      issues.push({
        path: "/palette/neutral",
        message: 'Required property "palette.neutral" must be a valid color string.',
      });
    }
  }

  if (!isRecord(input.typography)) {
    issues.push({
      path: "/typography",
      message: 'Required property "typography" must be an object.',
    });
  } else {
    const fontFamily = input.typography.fontFamily;
    if (
      !isRecord(fontFamily) ||
      !Array.isArray(fontFamily.sans) ||
      fontFamily.sans.length === 0 ||
      !fontFamily.sans.every(
        (entry): entry is string => typeof entry === "string" && entry.length > 0,
      )
    ) {
      issues.push({
        path: "/typography/fontFamily/sans",
        message: 'Required property "typography.fontFamily.sans" must be a non-empty string array.',
      });
    }
    checkNumberRange(input.typography.baseSize, "/typography/baseSize", 10, 32, issues);
  }

  if (!isRecord(input.geometry)) {
    issues.push({ path: "/geometry", message: 'Required property "geometry" must be an object.' });
  } else {
    checkNumberRange(input.geometry.spacingUnit, "/geometry/spacingUnit", 2, 16, issues);
    checkNumberRange(input.geometry.radiusBase, "/geometry/radiusBase", 0, 9999, issues);
  }

  if (input.color !== undefined) {
    if (!isRecord(input.color)) {
      issues.push({ path: "/color", message: 'Optional property "color" must be an object.' });
    } else {
      if (input.color.chromaScale !== undefined) {
        checkNumberRange(input.color.chromaScale, "/color/chromaScale", 0, 1.5, issues);
      }
      if (isRecord(input.color.semantic)) {
        checkOptionalColor(input.color.semantic.secondary, "/color/semantic/secondary", issues);
        checkOptionalColor(input.color.semantic.accent, "/color/semantic/accent", issues);
        checkOptionalColor(input.color.semantic.success, "/color/semantic/success", issues);
        checkOptionalColor(input.color.semantic.warning, "/color/semantic/warning", issues);
        checkOptionalColor(input.color.semantic.danger, "/color/semantic/danger", issues);
        checkOptionalColor(input.color.semantic.info, "/color/semantic/info", issues);
      }
      checkOptionalSchemeColorPair(input.color.canvas, "/color/canvas", "color.canvas", issues);
      checkOptionalSchemeColorPair(input.color.brand, "/color/brand", "color.brand", issues);
      checkOptionalSchemeColorPair(input.color.surface, "/color/surface", "color.surface", issues);
      checkOptionalSchemeColorPair(
        input.color.surfaceRecessed,
        "/color/surfaceRecessed",
        "color.surfaceRecessed",
        issues,
      );
      checkOptionalSchemeColorPair(
        input.color.foreground,
        "/color/foreground",
        "color.foreground",
        issues,
      );
      checkOptionalSchemeColorPair(
        input.color.foregroundMuted,
        "/color/foregroundMuted",
        "color.foregroundMuted",
        issues,
      );
      checkOptionalSchemeColorPair(input.color.border, "/color/border", "color.border", issues);
      if (
        input.color.preserveBrandSeed !== undefined &&
        typeof input.color.preserveBrandSeed !== "boolean"
      ) {
        issues.push({
          path: "/color/preserveBrandSeed",
          message: 'Optional property "color.preserveBrandSeed" must be a boolean.',
        });
      }
    }
  }

  if (input.surface !== undefined) {
    if (!isRecord(input.surface)) {
      issues.push({ path: "/surface", message: 'Optional property "surface" must be an object.' });
    } else {
      if (
        input.surface.material !== undefined &&
        (typeof input.surface.material !== "string" ||
          !VALID_SURFACE_MATERIALS.has(input.surface.material))
      ) {
        issues.push({
          path: "/surface/material",
          message: `Optional property "surface.material" must be one of: ${[...VALID_SURFACE_MATERIALS].join(", ")}.`,
        });
      }
      if (isRecord(input.surface.border)) {
        checkOptionalEnum(
          input.surface.border.style,
          VALID_BORDER_STYLES,
          "/surface/border/style",
          "surface.border.style",
          issues,
        );
        checkOptionalEnum(
          input.surface.border.colorMode,
          VALID_BORDER_COLOR_MODES,
          "/surface/border/colorMode",
          "surface.border.colorMode",
          issues,
        );
      }
      if (isRecord(input.surface.elevation)) {
        checkOptionalEnum(
          input.surface.elevation.model,
          VALID_ELEVATION_MODELS,
          "/surface/elevation/model",
          "surface.elevation.model",
          issues,
        );
        checkOptionalEnum(
          input.surface.elevation.shadowTint,
          VALID_SHADOW_TINTS,
          "/surface/elevation/shadowTint",
          "surface.elevation.shadowTint",
          issues,
        );
      }
      if (isRecord(input.surface.translucency)) {
        if (input.surface.translucency.opacity !== undefined) {
          checkNumberRange(
            input.surface.translucency.opacity,
            "/surface/translucency/opacity",
            0,
            1,
            issues,
          );
        }
        if (input.surface.translucency.blur !== undefined) {
          checkNumberRange(
            input.surface.translucency.blur,
            "/surface/translucency/blur",
            0,
            80,
            issues,
          );
        }
      }
      if (isRecord(input.surface.texture) && input.surface.texture.noiseOpacity !== undefined) {
        checkNumberRange(
          input.surface.texture.noiseOpacity,
          "/surface/texture/noiseOpacity",
          0,
          0.15,
          issues,
        );
      }
    }
  }

  if (input.typographyScale !== undefined) {
    validateTypographyScaleAxis(input.typographyScale, issues);
  }

  if (input.geometryScale !== undefined) {
    validateGeometryScaleAxis(input.geometryScale, issues);
  }

  if (input.interaction !== undefined) {
    validateInteractionAxis(input.interaction, issues);
  }

  if (input.defaults !== undefined) {
    validateDefaultsAxis(input.defaults, issues);
  }

  if (issues.length > 0 || !isVolouxConfigShape(input)) {
    return { ok: false, config: null, issues };
  }

  return { ok: true, config: resolveConfig(input), issues: [] };
}
