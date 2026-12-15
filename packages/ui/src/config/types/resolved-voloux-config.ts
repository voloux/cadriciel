import type { ColorInput } from "./color-input.js";
import type { VolouxPreset } from "./voloux-preset.js";

export interface ResolvedVolouxConfig {
  readonly version: "1.0";
  readonly preset: VolouxPreset;
  readonly palette: { readonly brand: ColorInput; readonly neutral: ColorInput };
  readonly typography: {
    readonly fontFamily: {
      readonly sans: readonly string[];
      readonly display: readonly string[];
      readonly serif: readonly string[];
      readonly mono: readonly string[];
    };
    readonly roles: {
      readonly body: "sans" | "serif" | "mono";
      readonly heading: "sans" | "display" | "serif" | "mono";
      readonly ui: "sans" | "mono";
    };
    readonly baseSize: number;
    readonly scaleRatio: number;
    readonly weights: {
      readonly regular: number;
      readonly medium: number;
      readonly semibold: number;
      readonly bold: number;
    };
    readonly lineHeightScale: number;
    readonly letterSpacingOffset: number;
    readonly tabularNumerals: boolean;
    readonly opticalSizing: boolean;
    readonly maxFontScale: number;
  };
  readonly geometry: {
    readonly spacingUnit: number;
    readonly radiusBase: number;
    readonly density: "compact" | "comfortable" | "spacious";
    readonly concentricRadius: boolean;
    readonly touchTargetMin: number;
    readonly controlHeightRatio: number;
    readonly borderRadiusCap: number;
  };
  readonly color: {
    readonly scheme: "system" | "light" | "dark";
    readonly contrast: "standard" | "high" | "apca-strict";
    readonly darkModel: "tonal-lift" | "hairline" | "shadow" | "glass-luminance";
    readonly semantic: {
      readonly secondary?: ColorInput | undefined;
      readonly accent?: ColorInput | undefined;
      readonly success?: ColorInput | undefined;
      readonly warning?: ColorInput | undefined;
      readonly danger?: ColorInput | undefined;
      readonly info?: ColorInput | undefined;
    };
    readonly canvas: {
      readonly light?: ColorInput | undefined;
      readonly dark?: ColorInput | undefined;
    };
    readonly chromaScale: number;
  };
  readonly surface: {
    readonly material:
      | "matte"
      | "frosted"
      | "liquid-glass"
      | "metallic"
      | "paper"
      | "clay"
      | "crt-matte";
    readonly translucency: {
      readonly opacity: number;
      readonly blur: number;
      readonly saturation: number;
      readonly tintStrength: number;
    };
    readonly refraction: {
      readonly index: number;
      readonly specularIntensity: number;
      readonly fresnelEdge: number;
      readonly chromaticAberration: number;
      readonly lightAngle: number | "pointer-reactive" | "gyro-reactive";
    };
    readonly border: {
      readonly width: number;
      readonly style:
        | "solid"
        | "hairline"
        | "inner-glow"
        | "gradient-rim"
        | "top-highlight"
        | "neon-edge"
        | "bevel"
        | "none";
      readonly opacity: number;
    };
    readonly elevation: {
      readonly model:
        | "none"
        | "layered-shadow"
        | "ambient-glow"
        | "neumorphic-dual"
        | "hard-offset"
        | "clay-puff"
        | "bevel-tactile"
        | "neon-glow";
      readonly intensity: number;
      readonly offsetScale: number;
    };
    readonly texture: { readonly noiseOpacity: number; readonly grainScale: number };
  };
  readonly motion: {
    readonly profile: "snappy" | "fluid" | "playful" | "calm" | "instant";
    readonly durationScale: number;
    readonly springs: {
      readonly micro: {
        readonly stiffness: number;
        readonly damping: number;
        readonly mass: number;
      };
      readonly standard: {
        readonly stiffness: number;
        readonly damping: number;
        readonly mass: number;
      };
      readonly expressive: {
        readonly stiffness: number;
        readonly damping: number;
        readonly mass: number;
      };
    };
    readonly easing: {
      readonly enter: readonly [number, number, number, number];
      readonly exit: readonly [number, number, number, number];
      readonly standard: readonly [number, number, number, number];
    };
    readonly reducedMotion: "system" | "fade" | "instant";
    readonly layoutTransitions: boolean;
  };
  readonly interaction: {
    readonly press: {
      readonly scale: number;
      readonly opacity: number;
      readonly effect: "ripple" | "tint" | "specular-shift" | "indent" | "none";
    };
    readonly hover: { readonly lift: number; readonly glow: number; readonly magnetism: number };
    readonly focusRing: {
      readonly width: number;
      readonly offset: number;
      readonly style: "solid" | "glow" | "double";
      readonly visibility: "keyboard-only" | "always";
    };
    readonly haptics: {
      readonly enabled: boolean;
      readonly intensity: "subtle" | "standard" | "crisp";
    };
    readonly audio: { readonly enabled: boolean; readonly profile: "none" | "subtle" | "tactile" };
    readonly gestures: {
      readonly enabled: boolean;
      readonly swipeThresholdPx: number;
      readonly swipeVelocityPxPerSec: number;
      readonly longPressDelayMs: number;
      readonly doubleTapWindowMs: number;
      readonly pinchZoom: boolean;
      readonly rubberBand: boolean;
      readonly pullToRefresh: boolean;
    };
    readonly dragAndDrop: {
      readonly enabled: boolean;
      readonly activationDistancePx: number;
      readonly touchLongPressToDrag: boolean;
      readonly dropPreviewStyle: "line" | "ghost" | "slot";
      readonly autoScrollEdgePx: number;
    };
    readonly resizing: {
      readonly enabled: boolean;
      readonly handleHitWidthPx: number;
      readonly snapToGridPx: number;
      readonly doubleClickReset: boolean;
      readonly showDimensionHud: boolean;
    };
    readonly scrubbing: {
      readonly enabled: boolean;
      readonly sensitivity: number;
      readonly fineMultiplier: number;
      readonly coarseMultiplier: number;
      readonly holdRepeatDelayMs: number;
      readonly holdRepeatIntervalMs: number;
    };
  };
  readonly layout: {
    readonly breakpoints: {
      readonly sm: number;
      readonly md: number;
      readonly lg: number;
      readonly xl: number;
      readonly xxl: number;
    };
    readonly direction: "ltr" | "rtl" | "auto";
    readonly safeArea: "auto" | "none";
    readonly zIndex: {
      readonly sticky: number;
      readonly dropdown: number;
      readonly overlay: number;
      readonly modal: number;
      readonly popover: number;
      readonly toast: number;
      readonly tooltip: number;
    };
    readonly scrollbar: "native" | "overlay-thin" | "hidden";
    readonly adaptivePresentation: "auto" | "web-style" | "native-style";
  };
  readonly icons: {
    readonly strokeWidth: number;
    readonly lineCap: "round" | "square";
    readonly opticalWeightMatch: boolean;
    readonly defaultSize: number;
  };
  readonly defaults: {
    readonly button: { readonly emphasis: "solid" | "soft" | "outline" | "ghost" | "glass" };
    readonly input: { readonly emphasis: "solid" | "soft" | "outline" | "ghost" | "glass" };
    readonly sheet: { readonly backdropBlur: boolean };
    readonly toast: {
      readonly position:
        | "top-start"
        | "top-center"
        | "top-end"
        | "bottom-start"
        | "bottom-center"
        | "bottom-end";
    };
    readonly date: { readonly firstDayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6 };
  };
}
