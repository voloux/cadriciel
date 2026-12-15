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
      surface: { type: "object" },
      typographyScale: { type: "object" },
      geometryScale: { type: "object" },
      motion: { type: "object" },
      interaction: { type: "object" },
      layout: { type: "object" },
      icons: { type: "object" },
      defaults: { type: "object" },
    },
  };
}
