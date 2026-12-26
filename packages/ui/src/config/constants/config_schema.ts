import { validPresets } from "./valid_presets.js";

import type { ConfigSchemaNode } from "../types/config_schema_node.js";

/**
 * Single source of truth for the `VolouxConfig` v1.0 contract: every accepted key, enum literal,
 * numeric bound, and documented default. `ConfigSchemaModel` walks this tree for both runtime
 * validation and JSON Schema generation.
 */
export const configSchema: ConfigSchemaNode = ((): ConfigSchemaNode => {
  const color: ConfigSchemaNode = { kind: "color" };

  const schemeColorPair: ConfigSchemaNode = {
    kind: "object",
    properties: { light: color, dark: color },
  };

  const typographyRole: ConfigSchemaNode = {
    kind: "enum",
    values: ["sans", "display", "serif", "mono"],
  };

  const textTransform: ConfigSchemaNode = {
    kind: "enum",
    values: ["none", "uppercase"],
    default: "none",
  };

  const fontWeight: ConfigSchemaNode = { kind: "number", min: 1, max: 1000 };

  const spring: ConfigSchemaNode = {
    kind: "object",
    required: ["stiffness", "damping", "mass"],
    properties: {
      stiffness: { kind: "number", min: 1, max: 5000 },
      damping: { kind: "number", min: 1, max: 500 },
      mass: { kind: "number", min: 0.05, max: 20 },
    },
  };

  const cubicBezier: ConfigSchemaNode = { kind: "cubicBezier" };

  const controlEmphasis: ConfigSchemaNode = {
    kind: "enum",
    values: ["solid", "soft", "outline", "ghost", "glass"],
  };

  const controlShape: ConfigSchemaNode = {
    kind: "enum",
    values: ["rounded", "pill", "sharp"],
    default: "rounded",
  };

  const pillShape: ConfigSchemaNode = {
    kind: "enum",
    values: ["pill", "rounded", "sharp"],
    default: "pill",
  };

  const breakpoint: ConfigSchemaNode = { kind: "number", min: 0, max: 10_000 };

  const zIndexLayer: ConfigSchemaNode = {
    kind: "number",
    min: 0,
    max: 2_147_483_647,
    integer: true,
  };

  return {
    kind: "object",
    required: ["version", "preset", "palette", "typography", "geometry"],
    properties: {
      $schema: { kind: "string" },
      version: { kind: "const", value: "1.0" },
      preset: { kind: "enum", values: validPresets },
      palette: {
        kind: "object",
        required: ["brand", "neutral"],
        properties: { brand: color, neutral: color },
      },
      typography: {
        kind: "object",
        required: ["fontFamily", "baseSize"],
        properties: {
          fontFamily: {
            kind: "object",
            required: ["sans"],
            properties: { sans: { kind: "fontStack" } },
          },
          baseSize: { kind: "number", min: 10, max: 32 },
        },
      },
      geometry: {
        kind: "object",
        required: ["spacingUnit", "radiusBase"],
        properties: {
          spacingUnit: { kind: "number", min: 2, max: 16 },
          radiusBase: { kind: "number", min: 0, max: 9999 },
        },
      },
      color: {
        kind: "object",
        properties: {
          scheme: { kind: "enum", values: ["system", "light", "dark"], default: "system" },
          contrast: { kind: "enum", values: ["standard", "high", "apca-strict"] },
          darkModel: {
            kind: "enum",
            values: ["tonal-lift", "hairline", "shadow", "glass-luminance"],
          },
          semantic: {
            kind: "object",
            properties: {
              secondary: color,
              accent: color,
              success: color,
              warning: color,
              danger: color,
              info: color,
            },
          },
          canvas: schemeColorPair,
          brand: schemeColorPair,
          surface: schemeColorPair,
          surfaceRecessed: schemeColorPair,
          foreground: schemeColorPair,
          foregroundMuted: schemeColorPair,
          border: schemeColorPair,
          borderStrong: schemeColorPair,
          focusRing: schemeColorPair,
          scrim: schemeColorPair,
          preserveBrandSeed: { kind: "boolean", default: false },
          chromaScale: { kind: "number", min: 0, max: 1.5 },
          wideGamut: { kind: "boolean", default: true },
          respectSystemContrast: { kind: "boolean", default: true },
          hueTintedNeutrals: { kind: "boolean", default: true },
        },
      },
      surface: {
        kind: "object",
        properties: {
          material: {
            kind: "enum",
            values: ["matte", "frosted", "liquid-glass", "metallic", "paper", "clay", "crt-matte"],
          },
          translucency: {
            kind: "object",
            properties: {
              opacity: { kind: "number", min: 0, max: 1 },
              blur: { kind: "number", min: 0, max: 80 },
              saturation: { kind: "number", min: 0, max: 3 },
              tintStrength: { kind: "number", min: 0, max: 1 },
            },
          },
          refraction: {
            kind: "object",
            properties: {
              specularIntensity: { kind: "number", min: 0, max: 2 },
              fresnelEdge: { kind: "number", min: 0, max: 2 },
              lightAngle: { kind: "number", literals: ["pointer-reactive"] },
            },
          },
          border: {
            kind: "object",
            properties: {
              width: { kind: "number", min: 0, max: 16 },
              style: {
                kind: "enum",
                values: [
                  "solid",
                  "hairline",
                  "inner-glow",
                  "gradient-rim",
                  "top-highlight",
                  "neon-edge",
                  "bevel",
                ],
              },
              opacity: { kind: "number", min: 0, max: 1 },
              colorMode: { kind: "enum", values: ["subtle", "strong", "foreground", "tone"] },
            },
          },
          elevation: {
            kind: "object",
            properties: {
              model: {
                kind: "enum",
                values: [
                  "none",
                  "layered-shadow",
                  "hover-lift",
                  "ambient-glow",
                  "neumorphic-dual",
                  "hard-offset",
                  "clay-puff",
                  "bevel-tactile",
                  "neon-glow",
                  "bottom-lip",
                ],
              },
              intensity: { kind: "number", min: 0, max: 4 },
              offsetScale: { kind: "number", min: 0, max: 4 },
              shadowTint: { kind: "enum", values: ["neutral", "tone", "foreground", "brand"] },
            },
          },
          texture: {
            kind: "object",
            properties: {
              noiseOpacity: { kind: "number", min: 0, max: 0.15 },
              grainScale: { kind: "number", min: 0.1, max: 8 },
            },
          },
        },
      },
      typographyScale: {
        kind: "object",
        properties: {
          fontFamily: {
            kind: "object",
            properties: {
              display: { kind: "fontStack" },
              serif: { kind: "fontStack" },
              mono: { kind: "fontStack" },
            },
          },
          roles: {
            kind: "object",
            properties: {
              body: typographyRole,
              heading: typographyRole,
              ui: typographyRole,
              quote: typographyRole,
            },
          },
          scaleRatio: { kind: "number", min: 1, max: 2 },
          weights: {
            kind: "object",
            properties: {
              regular: fontWeight,
              medium: fontWeight,
              semibold: fontWeight,
              bold: fontWeight,
            },
          },
          lineHeightScale: { kind: "number", min: 0.8, max: 3 },
          letterSpacingOffset: { kind: "number", min: -0.2, max: 0.5 },
          headingLetterSpacing: { kind: "number", min: -0.1, max: 0.2 },
          headingTransform: textTransform,
          uiTransform: textTransform,
          overlineTransform: { ...textTransform, default: "uppercase" },
          tabularNumerals: { kind: "boolean", default: true },
          opticalSizing: { kind: "boolean", default: true },
          maxFontScale: { kind: "number", min: 1, max: 5, default: 2 },
          preventWeightShift: { kind: "boolean", default: true },
          textWrapHeadings: { kind: "enum", values: ["balance", "wrap"], default: "balance" },
          textWrapBody: { kind: "enum", values: ["pretty", "wrap"], default: "pretty" },
        },
      },
      geometryScale: {
        kind: "object",
        properties: {
          density: {
            kind: "enum",
            values: ["compact", "comfortable", "spacious"],
            default: "comfortable",
          },
          concentricRadius: { kind: "boolean", default: true },
          concentricRadiusFloor: { kind: "number", min: 0, max: 16, default: 4 },
          opticalIconPadding: { kind: "boolean", default: true },
          touchTargetMin: { kind: "number", min: 0, max: 96, default: 44 },
          controlHeightRatio: { kind: "number", min: 0.5, max: 2, default: 1 },
          borderRadiusCap: { kind: "number", min: 0, max: 9999 },
          radiusMultiplier: { kind: "number", min: 0, max: 3 },
        },
      },
      motion: {
        kind: "object",
        properties: {
          profile: { kind: "enum", values: ["snappy", "fluid", "playful", "calm", "instant"] },
          durationScale: { kind: "number", min: 0, max: 4 },
          springs: {
            kind: "object",
            properties: { micro: spring, standard: spring, expressive: spring },
          },
          easing: {
            kind: "object",
            properties: { enter: cubicBezier, exit: cubicBezier, standard: cubicBezier },
          },
          reducedMotion: { kind: "enum", values: ["system", "fade", "instant"], default: "system" },
          layoutTransitions: { kind: "boolean", default: true },
          atomicThemeSwitch: { kind: "boolean", default: true },
          pauseOffscreenAnimations: { kind: "boolean", default: true },
        },
      },
      interaction: {
        kind: "object",
        properties: {
          press: {
            kind: "object",
            properties: {
              scale: { kind: "number", min: 0.5, max: 1.2 },
              opacity: { kind: "number", min: 0, max: 1 },
              effect: {
                kind: "enum",
                values: ["ripple", "tint", "specular-shift", "indent", "none"],
              },
              dragSlopPx: { kind: "number", min: 0, max: 24, default: 6 },
              touchSyntheticMouseDelayMs: { kind: "number", min: 0, max: 1000, default: 500 },
            },
          },
          hover: {
            kind: "object",
            properties: {
              lift: { kind: "number", min: 0, max: 24 },
              glow: { kind: "number", min: 0, max: 1 },
              magnetism: { kind: "number", min: 0, max: 1 },
            },
          },
          focusRing: {
            kind: "object",
            properties: {
              width: { kind: "number", min: 1, max: 8 },
              offset: { kind: "number", min: -8, max: 12 },
              style: { kind: "enum", values: ["solid", "glow", "double"] },
              visibility: { kind: "enum", values: ["keyboard-only", "always"] },
            },
          },
          disabledOpacity: { kind: "number", min: 0.2, max: 1, default: 0.5 },
          haptics: {
            kind: "enum",
            values: ["none", "subtle", "standard", "crisp"],
            default: "standard",
          },
          audio: { kind: "enum", values: ["none", "subtle", "tactile"], default: "none" },
          gestures: {
            kind: "object",
            properties: {
              enabled: { kind: "boolean", default: true },
              swipeThresholdPx: { kind: "number", min: 16, max: 240, default: 48 },
              swipeVelocityPxPerSec: { kind: "number", min: 100, max: 2000, default: 520 },
              longPressDelayMs: { kind: "number", min: 200, max: 1500, default: 480 },
              doubleTapWindowMs: { kind: "number", min: 150, max: 600, default: 300 },
              pinchZoom: { kind: "boolean", default: true },
              rubberBand: { kind: "boolean", default: true },
              pullToRefresh: { kind: "boolean", default: true },
            },
          },
          dragAndDrop: {
            kind: "object",
            properties: {
              enabled: { kind: "boolean", default: true },
              activationDistancePx: { kind: "number", min: 0, max: 32, default: 6 },
              touchLongPressToDrag: { kind: "boolean", default: true },
              dropPreviewStyle: {
                kind: "enum",
                values: ["line", "ghost", "slot"],
                default: "line",
              },
              autoScrollEdgePx: { kind: "number", min: 0, max: 160, default: 48 },
            },
          },
          resizing: {
            kind: "object",
            properties: {
              enabled: { kind: "boolean", default: true },
              handleHitWidthPx: { kind: "number", min: 4, max: 24, default: 10 },
              snapToGridPx: { kind: "number", min: 0, max: 64, default: 0 },
              doubleClickReset: { kind: "boolean", default: true },
              showDimensionHud: { kind: "boolean", default: true },
            },
          },
          scrubbing: {
            kind: "object",
            properties: {
              enabled: { kind: "boolean", default: true },
              sensitivity: { kind: "number", min: 0.25, max: 4, default: 1 },
              fineMultiplier: { kind: "number", min: 0.01, max: 1, default: 0.1 },
              coarseMultiplier: { kind: "number", min: 1, max: 100, default: 10 },
              holdRepeatDelayMs: { kind: "number", min: 150, max: 1000, default: 380 },
              holdRepeatIntervalMs: { kind: "number", min: 25, max: 300, default: 75 },
            },
          },
          menuOpenOnPointerDown: { kind: "boolean", default: true },
          overlayOutsidePressMode: {
            kind: "enum",
            values: ["pass-through", "consume"],
            default: "pass-through",
          },
          shortcuts: {
            kind: "object",
            properties: {
              enabled: { kind: "boolean", default: true },
              chordTimeoutMs: { kind: "number", min: 200, max: 3000, default: 800 },
            },
          },
          diagnostics: { kind: "boolean", default: true },
        },
      },
      layout: {
        kind: "object",
        properties: {
          breakpoints: {
            kind: "object",
            properties: {
              sm: breakpoint,
              md: breakpoint,
              lg: breakpoint,
              xl: breakpoint,
              xxl: breakpoint,
            },
          },
          direction: { kind: "enum", values: ["ltr", "rtl", "auto"], default: "auto" },
          safeArea: { kind: "enum", values: ["auto", "none"], default: "auto" },
          zIndex: {
            kind: "object",
            properties: {
              sticky: zIndexLayer,
              dropdown: zIndexLayer,
              overlay: zIndexLayer,
              modal: zIndexLayer,
              popover: zIndexLayer,
              toast: zIndexLayer,
              tooltip: zIndexLayer,
            },
          },
          scrollbar: {
            kind: "enum",
            values: ["native", "overlay-thin", "hidden"],
            default: "overlay-thin",
          },
          adaptivePresentation: {
            kind: "enum",
            values: ["auto", "web-style", "native-style"],
            default: "auto",
          },
          cssLayer: { kind: "string", default: "voloux" },
          topLayer: { kind: "boolean", default: true },
          anchorPositioning: { kind: "enum", values: ["hybrid", "js-only"], default: "hybrid" },
          containerQueries: { kind: "boolean", default: true },
        },
      },
      icons: {
        kind: "object",
        properties: {
          strokeWidth: { kind: "number", min: 0.5, max: 4 },
          lineCap: { kind: "enum", values: ["round", "square"] },
          opticalWeightMatch: { kind: "boolean", default: true },
          defaultSize: { kind: "number", min: 8, max: 96, default: 20 },
          autoMirrorDirectionalIcons: { kind: "boolean", default: true },
        },
      },
      defaults: {
        kind: "object",
        properties: {
          button: {
            kind: "object",
            properties: {
              emphasis: controlEmphasis,
              shape: controlShape,
              fontWeight: {
                kind: "enum",
                values: ["regular", "medium", "semibold", "bold"],
                default: "semibold",
              },
              textTransform,
            },
          },
          input: {
            kind: "object",
            properties: {
              emphasis: controlEmphasis,
              shape: controlShape,
              borderless: { kind: "boolean", default: false },
              fill: { kind: "enum", values: ["recessed", "surface"], default: "recessed" },
            },
          },
          card: {
            kind: "object",
            properties: {
              emphasis: { kind: "enum", values: ["soft", "outline", "glass"], default: "soft" },
              tier: { kind: "enum", values: ["base", "raised", "recessed"], default: "raised" },
              radius: {
                kind: "enum",
                values: ["none", "xs", "sm", "md", "lg", "xl"],
                default: "lg",
              },
            },
          },
          badge: {
            kind: "object",
            properties: {
              emphasis: { kind: "enum", values: ["solid", "soft", "outline"], default: "solid" },
              shape: pillShape,
              textTransform,
            },
          },
          chip: { kind: "object", properties: { shape: pillShape } },
          link: {
            kind: "object",
            properties: {
              tone: {
                kind: "enum",
                values: [
                  "neutral",
                  "brand",
                  "secondary",
                  "accent",
                  "success",
                  "warning",
                  "danger",
                  "info",
                ],
                default: "brand",
              },
              underline: { kind: "enum", values: ["always", "hover", "none"], default: "hover" },
            },
          },
          tabs: {
            kind: "object",
            properties: {
              variant: {
                kind: "enum",
                values: ["underline", "pill", "segmented", "glass"],
                default: "underline",
              },
            },
          },
          avatar: {
            kind: "object",
            properties: {
              shape: { kind: "enum", values: ["circle", "rounded", "square"], default: "circle" },
            },
          },
          sheet: { kind: "object", properties: { backdropBlur: { kind: "boolean" } } },
          toast: {
            kind: "object",
            properties: {
              position: {
                kind: "enum",
                values: [
                  "top-start",
                  "top-center",
                  "top-end",
                  "bottom-start",
                  "bottom-center",
                  "bottom-end",
                ],
                default: "bottom-end",
              },
              stacked: { kind: "boolean", default: false },
              hotkey: { kind: "string", default: "F6" },
            },
          },
          switch: { kind: "object", properties: { shape: pillShape } },
          date: {
            kind: "object",
            properties: {
              firstDayOfWeek: { kind: "number", min: 0, max: 6, integer: true, default: 0 },
              segmented: { kind: "boolean", default: false },
              calendar: { kind: "string", default: "gregory" },
              timeZone: { kind: "string" },
            },
          },
          tooltip: {
            kind: "object",
            properties: {
              warmupDelayMs: { kind: "number", min: 0, max: 2000, default: 400 },
              cooldownMs: { kind: "number", min: 0, max: 2000, default: 300 },
            },
          },
          select: {
            kind: "object",
            properties: { nativeProgressive: { kind: "boolean", default: false } },
          },
          formField: {
            kind: "object",
            properties: {
              validationMode: {
                kind: "enum",
                values: ["onBlur", "onChange", "onSubmit", "eager"],
                default: "onBlur",
              },
            },
          },
          tokens: {
            kind: "object",
            properties: {
              buttonBg: { kind: "string" },
              buttonRadius: { kind: "length" },
              cardBg: { kind: "string" },
              cardRadius: { kind: "length" },
              inputBg: { kind: "string" },
              inputRadius: { kind: "length" },
              modalRadius: { kind: "length" },
              popoverRadius: { kind: "length" },
              toastRadius: { kind: "length" },
            },
          },
        },
      },
    },
  };
})();
