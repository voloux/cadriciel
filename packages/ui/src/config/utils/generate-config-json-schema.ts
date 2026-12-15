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
      color: {
        type: "object",
        properties: {
          scheme: { type: "string", enum: ["system", "light", "dark"] },
          contrast: { type: "string", enum: ["standard", "high", "apca-strict"] },
          darkModel: {
            type: "string",
            enum: ["tonal-lift", "hairline", "shadow", "glass-luminance"],
          },
          semantic: {
            type: "object",
            properties: {
              secondary: { type: "string" },
              accent: { type: "string" },
              success: { type: "string" },
              warning: { type: "string" },
              danger: { type: "string" },
              info: { type: "string" },
            },
          },
          canvas: {
            type: "object",
            properties: { light: { type: "string" }, dark: { type: "string" } },
          },
          brand: {
            type: "object",
            properties: { light: { type: "string" }, dark: { type: "string" } },
          },
          surface: {
            type: "object",
            properties: { light: { type: "string" }, dark: { type: "string" } },
          },
          surfaceRecessed: {
            type: "object",
            properties: { light: { type: "string" }, dark: { type: "string" } },
          },
          foreground: {
            type: "object",
            properties: { light: { type: "string" }, dark: { type: "string" } },
          },
          foregroundMuted: {
            type: "object",
            properties: { light: { type: "string" }, dark: { type: "string" } },
          },
          border: {
            type: "object",
            properties: { light: { type: "string" }, dark: { type: "string" } },
          },
          preserveBrandSeed: { type: "boolean", default: false },
          chromaScale: { type: "number", minimum: 0, maximum: 1.5 },
        },
      },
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
              width: { type: "number", minimum: 0 },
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
              opacity: { type: "number", minimum: 0, maximum: 1 },
              colorMode: { type: "string", enum: ["subtle", "strong", "foreground", "tone"] },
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
                  "bottom-lip",
                ],
              },
              intensity: { type: "number", minimum: 0 },
              offsetScale: { type: "number", minimum: 0 },
              shadowTint: { type: "string", enum: ["neutral", "tone", "foreground", "brand"] },
            },
          },
        },
      },
      typographyScale: {
        type: "object",
        properties: {
          roles: {
            type: "object",
            properties: {
              body: { type: "string", enum: ["sans", "display", "serif", "mono"] },
              heading: { type: "string", enum: ["sans", "display", "serif", "mono"] },
              ui: { type: "string", enum: ["sans", "display", "serif", "mono"] },
            },
          },
          headingLetterSpacing: { type: "number", minimum: -0.1, maximum: 0.2 },
          headingTransform: { type: "string", enum: ["none", "uppercase"], default: "none" },
          uiTransform: { type: "string", enum: ["none", "uppercase"], default: "none" },
        },
      },
      geometryScale: {
        type: "object",
        properties: { radiusMultiplier: { type: "number", minimum: 0, maximum: 3 } },
      },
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
      defaults: {
        type: "object",
        properties: {
          button: {
            type: "object",
            properties: {
              emphasis: { type: "string", enum: ["solid", "soft", "outline", "ghost", "glass"] },
              shape: { type: "string", enum: ["rounded", "pill", "sharp"], default: "rounded" },
              fontWeight: {
                type: "string",
                enum: ["medium", "semibold", "bold"],
                default: "semibold",
              },
              textTransform: { type: "string", enum: ["none", "uppercase"], default: "none" },
            },
          },
          input: {
            type: "object",
            properties: {
              emphasis: { type: "string", enum: ["solid", "soft", "outline", "ghost", "glass"] },
              shape: { type: "string", enum: ["rounded", "pill", "sharp"], default: "rounded" },
              borderless: { type: "boolean", default: false },
            },
          },
          card: {
            type: "object",
            properties: {
              emphasis: { type: "string", enum: ["soft", "outline", "glass"], default: "soft" },
              tier: { type: "string", enum: ["base", "raised", "recessed"], default: "raised" },
              radius: {
                type: "string",
                enum: ["none", "xs", "sm", "md", "lg", "xl"],
                default: "lg",
              },
            },
          },
          badge: {
            type: "object",
            properties: {
              emphasis: { type: "string", enum: ["solid", "soft", "outline"], default: "solid" },
              shape: { type: "string", enum: ["pill", "rounded", "sharp"], default: "pill" },
              textTransform: { type: "string", enum: ["none", "uppercase"], default: "none" },
            },
          },
          tabs: {
            type: "object",
            properties: {
              variant: {
                type: "string",
                enum: ["underline", "pill", "segmented", "glass"],
                default: "underline",
              },
            },
          },
          avatar: {
            type: "object",
            properties: {
              shape: { type: "string", enum: ["circle", "rounded", "square"], default: "circle" },
            },
          },
          sheet: { type: "object", properties: { backdropBlur: { type: "boolean" } } },
          toast: {
            type: "object",
            properties: {
              position: {
                type: "string",
                enum: [
                  "top-start",
                  "top-center",
                  "top-end",
                  "bottom-start",
                  "bottom-center",
                  "bottom-end",
                ],
                default: "bottom-end",
              },
            },
          },
          switch: {
            type: "object",
            properties: {
              shape: { type: "string", enum: ["pill", "rounded", "sharp"], default: "pill" },
            },
          },
          date: {
            type: "object",
            properties: { firstDayOfWeek: { type: "integer", minimum: 0, maximum: 6, default: 0 } },
          },
        },
      },
    },
  };
}
