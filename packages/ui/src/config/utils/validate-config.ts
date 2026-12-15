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

const VALID_ELEVATION_MODELS = new Set<string>([
  "none",
  "layered-shadow",
  "ambient-glow",
  "neumorphic-dual",
  "hard-offset",
  "clay-puff",
  "bevel-tactile",
  "neon-glow",
]);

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
      if (isRecord(input.color.canvas)) {
        checkOptionalColor(input.color.canvas.light, "/color/canvas/light", issues);
        checkOptionalColor(input.color.canvas.dark, "/color/canvas/dark", issues);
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
      if (
        isRecord(input.surface.border) &&
        input.surface.border.style !== undefined &&
        (typeof input.surface.border.style !== "string" ||
          !VALID_BORDER_STYLES.has(input.surface.border.style))
      ) {
        issues.push({
          path: "/surface/border/style",
          message: `Optional property "surface.border.style" must be one of: ${[...VALID_BORDER_STYLES].join(", ")}.`,
        });
      }
      if (
        isRecord(input.surface.elevation) &&
        input.surface.elevation.model !== undefined &&
        (typeof input.surface.elevation.model !== "string" ||
          !VALID_ELEVATION_MODELS.has(input.surface.elevation.model))
      ) {
        issues.push({
          path: "/surface/elevation/model",
          message: `Optional property "surface.elevation.model" must be one of: ${[...VALID_ELEVATION_MODELS].join(", ")}.`,
        });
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

  if (input.interaction !== undefined) {
    validateInteractionAxis(input.interaction, issues);
  }

  if (issues.length > 0 || !isVolouxConfigShape(input)) {
    return { ok: false, config: null, issues };
  }

  return { ok: true, config: resolveConfig(input), issues: [] };
}
