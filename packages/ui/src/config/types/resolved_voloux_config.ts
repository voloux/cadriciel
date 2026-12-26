import type { ColorInput } from "./color_input.js";
import type { VolouxPreset } from "./voloux_preset.js";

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
      readonly body: "sans" | "display" | "serif" | "mono";
      readonly heading: "sans" | "display" | "serif" | "mono";
      readonly ui: "sans" | "display" | "serif" | "mono";
      readonly quote: "sans" | "display" | "serif" | "mono";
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
    readonly headingLetterSpacing?: number | undefined;
    readonly headingTransform: "none" | "uppercase";
    readonly uiTransform: "none" | "uppercase";
    readonly overlineTransform: "none" | "uppercase";
    readonly tabularNumerals: boolean;
    readonly opticalSizing: boolean;
    readonly maxFontScale: number;
    readonly preventWeightShift: boolean;
    readonly textWrapHeadings: "balance" | "wrap";
    readonly textWrapBody: "pretty" | "wrap";
  };
  readonly geometry: {
    readonly spacingUnit: number;
    readonly radiusBase: number;
    readonly radiusMultiplier: number;
    readonly density: "compact" | "comfortable" | "spacious";
    readonly concentricRadius: boolean;
    readonly concentricRadiusFloor: number;
    readonly opticalIconPadding: boolean;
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
    readonly brand: {
      readonly light?: ColorInput | undefined;
      readonly dark?: ColorInput | undefined;
    };
    readonly surface: {
      readonly light?: ColorInput | undefined;
      readonly dark?: ColorInput | undefined;
    };
    readonly surfaceRecessed: {
      readonly light?: ColorInput | undefined;
      readonly dark?: ColorInput | undefined;
    };
    readonly foreground: {
      readonly light?: ColorInput | undefined;
      readonly dark?: ColorInput | undefined;
    };
    readonly foregroundMuted: {
      readonly light?: ColorInput | undefined;
      readonly dark?: ColorInput | undefined;
    };
    readonly border: {
      readonly light?: ColorInput | undefined;
      readonly dark?: ColorInput | undefined;
    };
    readonly borderStrong: {
      readonly light?: ColorInput | undefined;
      readonly dark?: ColorInput | undefined;
    };
    readonly focusRing: {
      readonly light?: ColorInput | undefined;
      readonly dark?: ColorInput | undefined;
    };
    readonly scrim: {
      readonly light?: ColorInput | undefined;
      readonly dark?: ColorInput | undefined;
    };
    readonly preserveBrandSeed: boolean;
    readonly chromaScale: number;
    readonly wideGamut: boolean;
    readonly respectSystemContrast: boolean;
    readonly hueTintedNeutrals: boolean;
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
      readonly specularIntensity: number;
      readonly fresnelEdge: number;
      readonly lightAngle: number | "pointer-reactive";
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
        | "bevel";
      readonly opacity: number;
      readonly colorMode: "subtle" | "strong" | "foreground" | "tone";
    };
    readonly elevation: {
      readonly model:
        | "none"
        | "layered-shadow"
        | "hover-lift"
        | "ambient-glow"
        | "neumorphic-dual"
        | "hard-offset"
        | "clay-puff"
        | "bevel-tactile"
        | "neon-glow"
        | "bottom-lip";
      readonly intensity: number;
      readonly offsetScale: number;
      readonly shadowTint: "neutral" | "tone" | "foreground" | "brand";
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
    readonly atomicThemeSwitch: boolean;
    readonly pauseOffscreenAnimations: boolean;
  };
  readonly interaction: {
    readonly press: {
      readonly scale: number;
      readonly opacity: number;
      readonly effect: "ripple" | "tint" | "specular-shift" | "indent" | "none";
      readonly dragSlopPx: number;
      readonly touchSyntheticMouseDelayMs: number;
    };
    readonly hover: { readonly lift: number; readonly glow: number; readonly magnetism: number };
    readonly focusRing: {
      readonly width: number;
      readonly offset: number;
      readonly style: "solid" | "glow" | "double";
      readonly visibility: "keyboard-only" | "always";
    };
    readonly disabledOpacity: number;
    readonly haptics: "none" | "subtle" | "standard" | "crisp";
    readonly audio: "none" | "subtle" | "tactile";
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
    readonly menuOpenOnPointerDown: boolean;
    readonly overlayOutsidePressMode: "pass-through" | "consume";
    readonly shortcuts: { readonly enabled: boolean; readonly chordTimeoutMs: number };
    readonly diagnostics: boolean;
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
    readonly cssLayer: string;
    readonly topLayer: boolean;
    readonly anchorPositioning: "hybrid" | "js-only";
    readonly containerQueries: boolean;
  };
  readonly icons: {
    readonly strokeWidth: number;
    readonly lineCap: "round" | "square";
    readonly opticalWeightMatch: boolean;
    readonly defaultSize: number;
    readonly autoMirrorDirectionalIcons: boolean;
  };
  readonly defaults: {
    readonly button: {
      readonly emphasis: "solid" | "soft" | "outline" | "ghost" | "glass";
      readonly shape: "rounded" | "pill" | "sharp";
      readonly fontWeight: "regular" | "medium" | "semibold" | "bold";
      readonly textTransform: "none" | "uppercase";
    };
    readonly input: {
      readonly emphasis: "solid" | "soft" | "outline" | "ghost" | "glass";
      readonly shape: "rounded" | "pill" | "sharp";
      readonly borderless: boolean;
      readonly fill: "recessed" | "surface";
    };
    readonly card: {
      readonly emphasis: "soft" | "outline" | "glass";
      readonly tier: "base" | "raised" | "recessed";
      readonly radius: "none" | "xs" | "sm" | "md" | "lg" | "xl";
    };
    readonly badge: {
      readonly emphasis: "solid" | "soft" | "outline";
      readonly shape: "pill" | "rounded" | "sharp";
      readonly textTransform: "none" | "uppercase";
    };
    readonly chip: { readonly shape: "pill" | "rounded" | "sharp" };
    readonly link: {
      readonly tone:
        | "neutral"
        | "brand"
        | "secondary"
        | "accent"
        | "success"
        | "warning"
        | "danger"
        | "info";
      readonly underline: "always" | "hover" | "none";
    };
    readonly tabs: { readonly variant: "underline" | "pill" | "segmented" | "glass" };
    readonly avatar: { readonly shape: "circle" | "rounded" | "square" };
    readonly sheet: { readonly backdropBlur: boolean };
    readonly toast: {
      readonly position:
        | "top-start"
        | "top-center"
        | "top-end"
        | "bottom-start"
        | "bottom-center"
        | "bottom-end";
      readonly stacked: boolean;
      readonly hotkey: string;
    };
    readonly switch: { readonly shape: "pill" | "rounded" | "sharp" };
    readonly date: {
      readonly firstDayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6;
      readonly segmented: boolean;
      readonly calendar: string;
      readonly timeZone?: string | undefined;
    };
    readonly tooltip: { readonly warmupDelayMs: number; readonly cooldownMs: number };
    readonly select: { readonly nativeProgressive: boolean };
    readonly formField: { readonly validationMode: "onBlur" | "onChange" | "onSubmit" | "eager" };
    readonly tokens: {
      readonly buttonBg?: string | undefined;
      readonly buttonRadius?: string | undefined;
      readonly cardBg?: string | undefined;
      readonly cardRadius?: string | undefined;
      readonly inputBg?: string | undefined;
      readonly inputRadius?: string | undefined;
      readonly modalRadius?: string | undefined;
      readonly popoverRadius?: string | undefined;
      readonly toastRadius?: string | undefined;
    };
  };
}
