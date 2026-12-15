import { validPresets } from "../constants/valid-presets.js";

export function generateConfigJsonSchema(): Record<string, unknown> {
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: "https://voloux.dev/schemas/config-v1.json",
    title: "Voloux Uniform Configuration",
    type: "object",
    additionalProperties: false,
    required: ["version", "preset", "palette", "typography", "geometry"],
    properties: {
      $schema: { type: "string" },
      version: { const: "1.0" },
      preset: { type: "string", enum: [...validPresets] },
      palette: {
        type: "object",
        additionalProperties: false,
        required: ["brand", "neutral"],
        properties: { brand: { type: "string" }, neutral: { type: "string" } },
      },
      typography: {
        type: "object",
        additionalProperties: false,
        required: ["fontFamily", "baseSize"],
        properties: {
          fontFamily: {
            type: "object",
            additionalProperties: false,
            required: ["sans"],
            properties: { sans: { type: "array", minItems: 1, items: { type: "string" } } },
          },
          baseSize: { type: "number", minimum: 10, maximum: 32 },
        },
      },
      geometry: {
        type: "object",
        additionalProperties: false,
        required: ["spacingUnit", "radiusBase"],
        properties: {
          spacingUnit: { type: "number", minimum: 2, maximum: 16 },
          radiusBase: { type: "number", minimum: 0, maximum: 9999 },
        },
      },
      color: { type: "object" },
      surface: {
        type: "object",
        properties: {
          material: {
            type: "string",
            enum: ["matte", "frosted", "liquid-glass", "metallic", "paper", "clay", "crt-matte"],
          },
          border: {
            type: "object",
            properties: {
              style: {
                type: "string",
                enum: [
                  "solid",
                  "hairline",
                  "inner-glow",
                  "gradient-rim",
                  "top-highlight",
                  "neon-edge",
                  "bevel",
                  "none",
                ],
              },
            },
          },
          elevation: {
            type: "object",
            properties: {
              model: {
                type: "string",
                enum: [
                  "none",
                  "layered-shadow",
                  "ambient-glow",
                  "neumorphic-dual",
                  "hard-offset",
                  "clay-puff",
                  "bevel-tactile",
                  "neon-glow",
                ],
              },
            },
          },
        },
      },
      typographyScale: { type: "object" },
      geometryScale: { type: "object" },
      motion: { type: "object" },
      interaction: {
        type: "object",
        properties: {
          gestures: {
            type: "object",
            properties: {
              enabled: { type: "boolean", default: true },
              swipeThresholdPx: { type: "number", minimum: 16, maximum: 240, default: 48 },
              swipeVelocityPxPerSec: { type: "number", minimum: 100, maximum: 2000, default: 520 },
              longPressDelayMs: { type: "number", minimum: 200, maximum: 1500, default: 480 },
              doubleTapWindowMs: { type: "number", minimum: 150, maximum: 600, default: 300 },
              pinchZoom: { type: "boolean", default: true },
              rubberBand: { type: "boolean", default: true },
              pullToRefresh: { type: "boolean", default: true },
            },
          },
          dragAndDrop: {
            type: "object",
            properties: {
              enabled: { type: "boolean", default: true },
              activationDistancePx: { type: "number", minimum: 0, maximum: 32, default: 6 },
              touchLongPressToDrag: { type: "boolean", default: true },
              dropPreviewStyle: {
                type: "string",
                enum: ["line", "ghost", "slot"],
                default: "line",
              },
              autoScrollEdgePx: { type: "number", minimum: 0, maximum: 160, default: 48 },
            },
          },
          resizing: {
            type: "object",
            properties: {
              enabled: { type: "boolean", default: true },
              handleHitWidthPx: { type: "number", minimum: 4, maximum: 24, default: 10 },
              snapToGridPx: { type: "number", minimum: 0, maximum: 64, default: 0 },
              doubleClickReset: { type: "boolean", default: true },
              showDimensionHud: { type: "boolean", default: true },
            },
          },
          scrubbing: {
            type: "object",
            properties: {
              enabled: { type: "boolean", default: true },
              sensitivity: { type: "number", minimum: 0.25, maximum: 4, default: 1 },
              fineMultiplier: { type: "number", minimum: 0.01, maximum: 1, default: 0.1 },
              coarseMultiplier: { type: "number", minimum: 1, maximum: 100, default: 10 },
              holdRepeatDelayMs: { type: "number", minimum: 150, maximum: 1000, default: 380 },
              holdRepeatIntervalMs: { type: "number", minimum: 25, maximum: 300, default: 75 },
            },
          },
        },
      },
      layout: { type: "object" },
      icons: { type: "object" },
      defaults: { type: "object" },
    },
  };
}
