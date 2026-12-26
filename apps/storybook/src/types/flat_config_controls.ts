import type { VolouxPreset } from "@voloux/ui/config";

export interface FlatConfigControls {
  // 1. Required
  readonly preset: VolouxPreset;
  readonly brandColor: string;
  readonly neutralColor: string;
  readonly sansFontFamily: string;
  readonly baseSize: number;
  readonly spacingUnit: number;
  readonly radiusBase: number;

  // 2. Color
  readonly colorScheme: "system" | "light" | "dark";
  readonly contrastMode: "standard" | "high" | "apca-strict";
  readonly darkModel: "tonal-lift" | "hairline" | "shadow" | "glass-luminance";
  readonly chromaScale: number;
  readonly secondaryColor: string;
  readonly accentColor: string;
  readonly successColor: string;
  readonly warningColor: string;
  readonly dangerColor: string;
  readonly infoColor: string;
  readonly canvasLight: string;
  readonly canvasDark: string;
  readonly brandLight: string;
  readonly brandDark: string;
  readonly surfaceLight: string;
  readonly surfaceDark: string;
  readonly surfaceRecessedLight: string;
  readonly surfaceRecessedDark: string;
  readonly foregroundLight: string;
  readonly foregroundDark: string;
  readonly foregroundMutedLight: string;
  readonly foregroundMutedDark: string;
  readonly borderLight: string;
  readonly borderDark: string;
  readonly borderStrongLight: string;
  readonly borderStrongDark: string;
  readonly focusRingColorLight: string;
  readonly focusRingColorDark: string;
  readonly scrimLight: string;
  readonly scrimDark: string;
  readonly preserveBrandSeed: boolean;
  readonly wideGamut: boolean;
  readonly hueTintedNeutrals: boolean;
  readonly respectSystemContrast: boolean;

  // 3. Surface & Optics
  readonly material:
    | "matte"
    | "frosted"
    | "liquid-glass"
    | "metallic"
    | "paper"
    | "clay"
    | "crt-matte";
  readonly translucencyOpacity: number;
  readonly translucencyBlur: number;
  readonly translucencySaturation: number;
  readonly translucencyTintStrength: number;
  readonly specularIntensity: number;
  readonly fresnelEdge: number;
  readonly lightAngleMode: "pointer-reactive" | "fixed";
  readonly lightAngleDeg: number;
  readonly borderWidth: number;
  readonly borderStyle:
    | "solid"
    | "hairline"
    | "inner-glow"
    | "gradient-rim"
    | "top-highlight"
    | "neon-edge"
    | "bevel";
  readonly borderOpacity: number;
  readonly borderColorMode: "subtle" | "strong" | "foreground" | "tone";
  readonly elevationModel:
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
  readonly elevationIntensity: number;
  readonly elevationOffsetScale: number;
  readonly elevationShadowTint: "neutral" | "tone" | "foreground" | "brand";
  readonly noiseOpacity: number;
  readonly grainScale: number;

  // 4. Typography Scale
  readonly displayFontFamily: string;
  readonly serifFontFamily: string;
  readonly monoFontFamily: string;
  readonly bodyFontRole: "sans" | "display" | "serif" | "mono";
  readonly headingFontRole: "sans" | "display" | "serif" | "mono";
  readonly uiFontRole: "sans" | "display" | "serif" | "mono";
  readonly quoteFontRole: "sans" | "display" | "serif" | "mono";
  readonly scaleRatio: number;
  readonly weightRegular: number;
  readonly weightMedium: number;
  readonly weightSemibold: number;
  readonly weightBold: number;
  readonly lineHeightScale: number;
  readonly letterSpacingOffset: number;
  /** Undefined keeps the tracking that the type scale gives each heading size. */
  readonly headingLetterSpacing: number | undefined;
  readonly headingTransform: "none" | "uppercase";
  readonly uiTransform: "none" | "uppercase";
  readonly overlineTransform: "none" | "uppercase";
  readonly tabularNumerals: boolean;
  readonly opticalSizing: boolean;
  readonly maxFontScale: number;
  readonly preventWeightShift: boolean;
  readonly textWrapHeadings: "balance" | "wrap";
  readonly textWrapBody: "pretty" | "wrap";

  // 5. Geometry Scale
  readonly density: "compact" | "comfortable" | "spacious";
  readonly concentricRadius: boolean;
  readonly concentricRadiusFloor: number;
  readonly opticalIconPadding: boolean;
  readonly touchTargetMin: number;
  readonly controlHeightRatio: number;
  readonly borderRadiusCap: number;
  readonly radiusMultiplier: number;

  // 6. Motion
  readonly motionProfile: "snappy" | "fluid" | "playful" | "calm" | "instant";
  readonly durationScale: number;
  readonly springMicroStiffness: number;
  readonly springMicroDamping: number;
  readonly springMicroMass: number;
  readonly springStandardStiffness: number;
  readonly springStandardDamping: number;
  readonly springStandardMass: number;
  readonly springExpressiveStiffness: number;
  readonly springExpressiveDamping: number;
  readonly springExpressiveMass: number;
  readonly easingEnter: string;
  readonly easingExit: string;
  readonly easingStandard: string;
  readonly reducedMotion: "system" | "fade" | "instant";
  readonly layoutTransitions: boolean;
  readonly atomicThemeSwitch: boolean;
  readonly pauseOffscreenAnimations: boolean;

  // 7. Interaction
  readonly pressScale: number;
  readonly pressOpacity: number;
  readonly pressEffect: "ripple" | "tint" | "specular-shift" | "indent" | "none";
  readonly hoverLift: number;
  readonly hoverGlow: number;
  readonly hoverMagnetism: number;
  readonly focusRingWidth: number;
  readonly focusRingOffset: number;
  readonly focusRingStyle: "solid" | "glow" | "double";
  readonly focusRingVisibility: "keyboard-only" | "always";
  readonly disabledOpacity: number;
  readonly hapticsIntensity: "none" | "subtle" | "standard" | "crisp";
  readonly audioProfile: "none" | "subtle" | "tactile";
  readonly gesturesEnabled: boolean;
  readonly gesturesSwipeThresholdPx: number;
  readonly gesturesSwipeVelocityPxPerSec: number;
  readonly gesturesLongPressDelayMs: number;
  readonly gesturesDoubleTapWindowMs: number;
  readonly gesturesPinchZoom: boolean;
  readonly gesturesRubberBand: boolean;
  readonly gesturesPullToRefresh: boolean;
  readonly dragAndDropEnabled: boolean;
  readonly dragAndDropActivationDistancePx: number;
  readonly dragAndDropTouchLongPressToDrag: boolean;
  readonly dragAndDropDropPreviewStyle: "line" | "ghost" | "slot";
  readonly dragAndDropAutoScrollEdgePx: number;
  readonly resizingEnabled: boolean;
  readonly resizingHandleHitWidthPx: number;
  readonly resizingSnapToGridPx: number;
  readonly resizingDoubleClickReset: boolean;
  readonly resizingShowDimensionHud: boolean;
  readonly scrubbingEnabled: boolean;
  readonly scrubbingSensitivity: number;
  readonly scrubbingFineMultiplier: number;
  readonly scrubbingCoarseMultiplier: number;
  readonly scrubbingHoldRepeatDelayMs: number;
  readonly scrubbingHoldRepeatIntervalMs: number;
  readonly pressDragSlopPx: number;
  readonly pressTouchSyntheticMouseDelayMs: number;
  readonly menuOpenOnPointerDown: boolean;
  readonly overlayOutsidePressMode: "pass-through" | "consume";
  readonly shortcutsEnabled: boolean;
  readonly shortcutsChordTimeoutMs: number;
  readonly diagnostics: boolean;

  // 8. Layout
  readonly breakpointSm: number;
  readonly breakpointMd: number;
  readonly breakpointLg: number;
  readonly breakpointXl: number;
  readonly breakpointXxl: number;
  readonly direction: "ltr" | "rtl" | "auto";
  readonly safeArea: "auto" | "none";
  readonly zIndexSticky: number;
  readonly zIndexDropdown: number;
  readonly zIndexOverlay: number;
  readonly zIndexModal: number;
  readonly zIndexPopover: number;
  readonly zIndexToast: number;
  readonly zIndexTooltip: number;
  readonly scrollbar: "native" | "overlay-thin" | "hidden";
  readonly adaptivePresentation: "auto" | "web-style" | "native-style";
  readonly cssLayer: string;
  readonly topLayer: boolean;
  readonly anchorPositioning: "hybrid" | "js-only";
  readonly containerQueries: boolean;

  // 9. Icons
  readonly iconStrokeWidth: number;
  readonly iconLineCap: "round" | "square";
  readonly iconOpticalWeightMatch: boolean;
  readonly iconDefaultSize: number;
  readonly iconAutoMirrorDirectional: boolean;

  // 10. Component Defaults
  readonly defaultButtonEmphasis: "solid" | "soft" | "outline" | "ghost" | "glass";
  readonly defaultButtonShape: "rounded" | "pill" | "sharp";
  readonly defaultButtonFontWeight: "regular" | "medium" | "semibold" | "bold";
  readonly defaultButtonTextTransform: "none" | "uppercase";
  readonly defaultInputEmphasis: "solid" | "soft" | "outline" | "ghost" | "glass";
  readonly defaultInputShape: "rounded" | "pill" | "sharp";
  readonly defaultInputBorderless: boolean;
  readonly defaultInputFill: "recessed" | "surface";
  readonly defaultCardEmphasis: "soft" | "outline" | "glass";
  readonly defaultCardTier: "base" | "raised" | "recessed";
  readonly defaultCardRadius: "none" | "xs" | "sm" | "md" | "lg" | "xl";
  readonly defaultBadgeEmphasis: "solid" | "soft" | "outline";
  readonly defaultBadgeShape: "pill" | "rounded" | "sharp";
  readonly defaultBadgeTextTransform: "none" | "uppercase";
  readonly defaultTabsVariant: "underline" | "pill" | "segmented" | "glass";
  readonly defaultAvatarShape: "circle" | "rounded" | "square";
  readonly defaultSheetBackdropBlur: boolean;
  readonly defaultToastPosition:
    | "top-start"
    | "top-center"
    | "top-end"
    | "bottom-start"
    | "bottom-center"
    | "bottom-end";
  readonly defaultSwitchShape: "pill" | "rounded" | "sharp";
  readonly defaultChipShape: "pill" | "rounded" | "sharp";
  readonly defaultLinkTone:
    | "neutral"
    | "brand"
    | "secondary"
    | "accent"
    | "success"
    | "warning"
    | "danger"
    | "info";
  readonly defaultLinkUnderline: "always" | "hover" | "none";
  readonly defaultFirstDayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  readonly tokenButtonRadius: string;
  readonly tokenInputRadius: string;
  readonly tokenCardRadius: string;
  readonly tokenModalRadius: string;
  readonly tokenPopoverRadius: string;
  readonly tokenToastRadius: string;
  readonly defaultToastStacked: boolean;
  readonly defaultToastHotkey: string;
  readonly defaultDateSegmented: boolean;
  readonly defaultDateCalendar: string;
  readonly defaultDateTimeZone: string;
  readonly defaultTooltipWarmupDelayMs: number;
  readonly defaultTooltipCooldownMs: number;
  readonly defaultSelectNativeProgressive: boolean;
  readonly defaultFormFieldValidationMode: "onBlur" | "onChange" | "onSubmit" | "eager";
  readonly tokenButtonBg: string;
  readonly tokenInputBg: string;
  readonly tokenCardBg: string;
}
