import { emphasisArgOptions } from "./emphasis_arg_options.ts";

import type { ArgTypes } from "@storybook/react-vite";

import type { FlatConfigControls } from "../types/flat_config_controls.js";

export const volouxConfigArgTypes: Partial<ArgTypes<FlatConfigControls>> = {
  // 1. Required
  preset: {
    description: "Base surface, optics, border, and elevation preset.",
    control: { type: "select" },
    options: [
      "flat",
      "elevated",
      "liquid-glass",
      "outlined",
      "soft",
      "neumorphic",
      "brutalist",
      "high-contrast",
      "claymorphic",
      "neo-brutalist",
      "bento",
      "frosted-acrylic",
      "skeuomorphic",
      "cyber-neon",
      "editorial",
      "terminal",
    ],
    table: { category: "1. Required" },
  },
  brandColor: {
    description: "Primary brand seed color used to generate the 12-step brand ramp.",
    control: { type: "color" },
    table: { category: "1. Required" },
  },
  neutralColor: {
    description: "Neutral seed color used for surfaces, borders, and body ink.",
    control: { type: "color" },
    table: { category: "1. Required" },
  },
  sansFontFamily: {
    description: "Comma-separated sans-serif font stack for UI copy.",
    control: { type: "text" },
    table: { category: "1. Required" },
  },
  baseSize: {
    description: "Root body font size in pixels.",
    control: { type: "range", min: 10, max: 32, step: 1 },
    table: { category: "1. Required" },
  },
  spacingUnit: {
    description: "Base spacing grid increment in pixels.",
    control: { type: "range", min: 2, max: 16, step: 1 },
    table: { category: "1. Required" },
  },
  radiusBase: {
    description: "Base border radius in pixels before concentric scaling.",
    control: { type: "range", min: 0, max: 40, step: 1 },
    table: { category: "1. Required" },
  },

  // 2. Color
  colorScheme: {
    description: "Active color scheme mode (system follows OS preference).",
    control: { type: "inline-radio" },
    options: ["system", "light", "dark"],
    table: { category: "2. Color" },
  },
  contrastMode: {
    description: "Automatic contrast enforcement tier for generated color ramps.",
    control: { type: "inline-radio" },
    options: ["standard", "high", "apca-strict"],
    table: { category: "2. Color" },
  },
  darkModel: {
    description: "Elevation differentiation strategy in dark mode.",
    control: { type: "select" },
    options: ["tonal-lift", "hairline", "shadow", "glass-luminance"],
    table: { category: "2. Color" },
  },
  chromaScale: {
    description: "Global OKLCH chroma multiplier across generated tonal ramps.",
    control: { type: "range", min: 0, max: 1.5, step: 0.05 },
    table: { category: "2. Color" },
  },
  secondaryColor: {
    description: "Optional secondary palette seed (blank = auto-derived).",
    control: { type: "color" },
    table: { category: "2. Color" },
  },
  accentColor: {
    description: "Optional accent palette seed (blank = auto-derived).",
    control: { type: "color" },
    table: { category: "2. Color" },
  },
  successColor: {
    description: "Optional success semantic seed color.",
    control: { type: "color" },
    table: { category: "2. Color" },
  },
  warningColor: {
    description: "Optional warning semantic seed color.",
    control: { type: "color" },
    table: { category: "2. Color" },
  },
  dangerColor: {
    description: "Optional danger semantic seed color.",
    control: { type: "color" },
    table: { category: "2. Color" },
  },
  infoColor: {
    description: "Optional informational semantic seed color.",
    control: { type: "color" },
    table: { category: "2. Color" },
  },
  canvasLight: {
    description: "Optional light-mode canvas background override.",
    control: { type: "color" },
    table: { category: "2. Color" },
  },
  canvasDark: {
    description: "Optional dark-mode canvas background override.",
    control: { type: "color" },
    table: { category: "2. Color" },
  },
  brandLight: {
    description: "Optional light-mode brand color override.",
    control: { type: "color" },
    table: { category: "2. Color" },
  },
  brandDark: {
    description: "Optional dark-mode brand color override.",
    control: { type: "color" },
    table: { category: "2. Color" },
  },
  surfaceLight: {
    description: "Optional light-mode raised surface fill override.",
    control: { type: "color" },
    table: { category: "2. Color" },
  },
  surfaceDark: {
    description: "Optional dark-mode raised surface fill override.",
    control: { type: "color" },
    table: { category: "2. Color" },
  },
  surfaceRecessedLight: {
    description: "Optional light-mode recessed surface fill override.",
    control: { type: "color" },
    table: { category: "2. Color" },
  },
  surfaceRecessedDark: {
    description: "Optional dark-mode recessed surface fill override.",
    control: { type: "color" },
    table: { category: "2. Color" },
  },
  foregroundLight: {
    description: "Optional light-mode primary foreground ink override.",
    control: { type: "color" },
    table: { category: "2. Color" },
  },
  foregroundDark: {
    description: "Optional dark-mode primary foreground ink override.",
    control: { type: "color" },
    table: { category: "2. Color" },
  },
  foregroundMutedLight: {
    description: "Optional light-mode muted foreground ink override.",
    control: { type: "color" },
    table: { category: "2. Color" },
  },
  foregroundMutedDark: {
    description: "Optional dark-mode muted foreground ink override.",
    control: { type: "color" },
    table: { category: "2. Color" },
  },
  borderLight: {
    description: "Optional light-mode subtle border color override.",
    control: { type: "color" },
    table: { category: "2. Color" },
  },
  borderDark: {
    description: "Optional dark-mode subtle border color override.",
    control: { type: "color" },
    table: { category: "2. Color" },
  },
  borderStrongLight: {
    description: "Optional light-mode strong border color override.",
    control: { type: "color" },
    table: { category: "2. Color" },
  },
  borderStrongDark: {
    description: "Optional dark-mode strong border color override.",
    control: { type: "color" },
    table: { category: "2. Color" },
  },
  focusRingColorLight: {
    description: "Optional light-mode focus ring color override.",
    control: { type: "color" },
    table: { category: "2. Color" },
  },
  focusRingColorDark: {
    description: "Optional dark-mode focus ring color override.",
    control: { type: "color" },
    table: { category: "2. Color" },
  },
  scrimLight: {
    description:
      "Optional light-mode color behind dialogs and sheets. Include an alpha value, for example #0F172A99.",
    control: { type: "color" },
    table: { category: "2. Color" },
  },
  scrimDark: {
    description:
      "Optional dark-mode color behind dialogs and sheets. Include an alpha value, for example #000000B3.",
    control: { type: "color" },
    table: { category: "2. Color" },
  },
  preserveBrandSeed: {
    description: "Keep the exact brand seed color at step 9 instead of shifting lightness.",
    control: { type: "boolean" },
    table: { category: "2. Color" },
  },
  wideGamut: {
    description: "Emit Display P3 colors on screens that support them.",
    control: { type: "boolean" },
    table: { category: "2. Color" },
  },
  hueTintedNeutrals: {
    description: "Tint gray surfaces with a trace of the neutral hue.",
    control: { type: "boolean" },
    table: { category: "2. Color" },
  },
  respectSystemContrast: {
    description: "Raise contrast when the operating system asks for more.",
    control: { type: "boolean" },
    table: { category: "2. Color" },
  },

  // 3. Surface & Optics
  material: {
    description: "Physical material model applied to surfaces.",
    control: { type: "select" },
    options: ["matte", "frosted", "liquid-glass", "metallic", "paper", "clay", "crt-matte"],
    table: { category: "3. Surface & Optics" },
  },
  translucencyOpacity: {
    description: "Surface fill opacity for translucent materials.",
    control: { type: "range", min: 0, max: 1, step: 0.02 },
    table: { category: "3. Surface & Optics" },
  },
  translucencyBlur: {
    description: "Backdrop blur radius in pixels.",
    control: { type: "range", min: 0, max: 80, step: 1 },
    table: { category: "3. Surface & Optics" },
  },
  translucencySaturation: {
    description: "Backdrop saturation multiplier for frosted and glass materials.",
    control: { type: "range", min: 0.5, max: 2.5, step: 0.05 },
    table: { category: "3. Surface & Optics" },
  },
  translucencyTintStrength: {
    description: "Tint mixing ratio blended into translucent fills.",
    control: { type: "range", min: 0, max: 1, step: 0.02 },
    table: { category: "3. Surface & Optics" },
  },
  specularIntensity: {
    description: "Intensity of directional specular surface sheen.",
    control: { type: "range", min: 0, max: 1, step: 0.02 },
    table: { category: "3. Surface & Optics" },
  },
  fresnelEdge: {
    description: "Edge rim luminance falloff around curved surfaces.",
    control: { type: "range", min: 0, max: 2, step: 0.02 },
    table: { category: "3. Surface & Optics" },
  },
  lightAngleMode: {
    description: "How the virtual light source angle updates.",
    control: { type: "inline-radio" },
    options: ["pointer-reactive", "fixed"],
    table: { category: "3. Surface & Optics" },
  },
  lightAngleDeg: {
    description: "Fixed virtual light angle in degrees when lightAngleMode is fixed.",
    control: { type: "range", min: 0, max: 360, step: 5 },
    table: { category: "3. Surface & Optics" },
  },
  borderWidth: {
    description: "Default surface border thickness in pixels.",
    control: { type: "range", min: 0, max: 6, step: 0.5 },
    table: { category: "3. Surface & Optics" },
  },
  borderStyle: {
    description: "Visual border rendering style.",
    control: { type: "select" },
    options: [
      "solid",
      "hairline",
      "inner-glow",
      "gradient-rim",
      "top-highlight",
      "neon-edge",
      "bevel",
    ],
    table: { category: "3. Surface & Optics" },
  },
  borderOpacity: {
    description: "Opacity applied to surface borders.",
    control: { type: "range", min: 0, max: 1, step: 0.02 },
    table: { category: "3. Surface & Optics" },
  },
  borderColorMode: {
    description: "Semantic border color token source applied to surfaces.",
    control: { type: "inline-radio" },
    options: ["subtle", "strong", "foreground", "tone"],
    table: { category: "3. Surface & Optics" },
  },
  elevationModel: {
    description: "Shadow and depth model for raised surfaces.",
    control: { type: "select" },
    options: [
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
    table: { category: "3. Surface & Optics" },
  },
  elevationIntensity: {
    description: "Overall shadow strength multiplier.",
    control: { type: "range", min: 0, max: 1.5, step: 0.02 },
    table: { category: "3. Surface & Optics" },
  },
  elevationOffsetScale: {
    description: "Vertical and horizontal shadow offset multiplier.",
    control: { type: "range", min: 0, max: 2, step: 0.05 },
    table: { category: "3. Surface & Optics" },
  },
  elevationShadowTint: {
    description: "Color source tinting surface elevation shadows.",
    control: { type: "inline-radio" },
    options: ["neutral", "tone", "foreground", "brand"],
    table: { category: "3. Surface & Optics" },
  },
  noiseOpacity: {
    description: "Surface texture noise opacity.",
    control: { type: "range", min: 0, max: 0.15, step: 0.005 },
    table: { category: "3. Surface & Optics" },
  },
  grainScale: {
    description: "Scale factor for procedural surface grain.",
    control: { type: "range", min: 0.25, max: 3, step: 0.05 },
    table: { category: "3. Surface & Optics" },
  },

  // 4. Typography Scale
  displayFontFamily: {
    description: "Font stack for display and hero headings.",
    control: { type: "text" },
    table: { category: "4. Typography Scale" },
  },
  serifFontFamily: {
    description: "Font stack for editorial and serif text.",
    control: { type: "text" },
    table: { category: "4. Typography Scale" },
  },
  monoFontFamily: {
    description: "Monospace font stack for code and tabular output.",
    control: { type: "text" },
    table: { category: "4. Typography Scale" },
  },
  bodyFontRole: {
    description: "Font family slot used for body copy.",
    control: { type: "inline-radio" },
    options: ["sans", "display", "serif", "mono"],
    table: { category: "4. Typography Scale" },
  },
  headingFontRole: {
    description: "Font family slot used for headings and display titles.",
    control: { type: "inline-radio" },
    options: ["sans", "display", "serif", "mono"],
    table: { category: "4. Typography Scale" },
  },
  uiFontRole: {
    description: "Font family slot used for UI labels and controls.",
    control: { type: "inline-radio" },
    options: ["sans", "display", "serif", "mono"],
    table: { category: "4. Typography Scale" },
  },
  quoteFontRole: {
    description: "Font family slot used for block quotations.",
    control: { type: "inline-radio" },
    options: ["sans", "display", "serif", "mono"],
    table: { category: "4. Typography Scale" },
  },
  scaleRatio: {
    description: "Modular typographic scale ratio between size steps.",
    control: { type: "range", min: 1.05, max: 1.5, step: 0.025 },
    table: { category: "4. Typography Scale" },
  },
  weightRegular: {
    description: "Font weight token for regular body text.",
    control: { type: "range", min: 100, max: 900, step: 50 },
    table: { category: "4. Typography Scale" },
  },
  weightMedium: {
    description: "Font weight token for medium emphasis text.",
    control: { type: "range", min: 100, max: 900, step: 50 },
    table: { category: "4. Typography Scale" },
  },
  weightSemibold: {
    description: "Font weight token for labels and subheadings.",
    control: { type: "range", min: 100, max: 900, step: 50 },
    table: { category: "4. Typography Scale" },
  },
  weightBold: {
    description: "Font weight token for headings and strong emphasis.",
    control: { type: "range", min: 100, max: 900, step: 50 },
    table: { category: "4. Typography Scale" },
  },
  lineHeightScale: {
    description: "Multiplier applied to computed line heights.",
    control: { type: "range", min: 1, max: 2, step: 0.05 },
    table: { category: "4. Typography Scale" },
  },
  letterSpacingOffset: {
    description: "Global tracking adjustment in em units.",
    control: { type: "range", min: -0.05, max: 0.1, step: 0.005 },
    table: { category: "4. Typography Scale" },
  },
  headingLetterSpacing: {
    description: "Dedicated letter-spacing adjustment for headings in em units.",
    control: { type: "range", min: -0.1, max: 0.2, step: 0.005 },
    table: { category: "4. Typography Scale" },
  },
  headingTransform: {
    description: "Text transform applied to Heading typography.",
    control: { type: "inline-radio" },
    options: ["none", "uppercase"],
    table: { category: "4. Typography Scale" },
  },
  uiTransform: {
    description: "Text transform applied to UI labels and control text.",
    control: { type: "inline-radio" },
    options: ["none", "uppercase"],
    table: { category: "4. Typography Scale" },
  },
  overlineTransform: {
    description: "Text transform applied to the small titles above groups of entries.",
    control: { type: "inline-radio" },
    options: ["none", "uppercase"],
    table: { category: "4. Typography Scale" },
  },
  tabularNumerals: {
    description: "Enable tabular-nums alignment for numeric displays.",
    control: { type: "boolean" },
    table: { category: "4. Typography Scale" },
  },
  opticalSizing: {
    description: "Enable variable font optical sizing where supported.",
    control: { type: "boolean" },
    table: { category: "4. Typography Scale" },
  },
  maxFontScale: {
    description: "Maximum dynamic type scaling cap for accessibility.",
    control: { type: "range", min: 1, max: 3, step: 0.1 },
    table: { category: "4. Typography Scale" },
  },
  preventWeightShift: {
    description: "Reserve the width of the bold label so selection never moves neighbors.",
    control: { type: "boolean" },
    table: { category: "4. Typography Scale" },
  },
  textWrapHeadings: {
    description: "How headings and dialog titles wrap.",
    control: { type: "inline-radio" },
    options: ["balance", "wrap"],
    table: { category: "4. Typography Scale" },
  },
  textWrapBody: {
    description: "How body copy wraps.",
    control: { type: "inline-radio" },
    options: ["pretty", "wrap"],
    table: { category: "4. Typography Scale" },
  },

  // 5. Geometry Scale
  density: {
    description: "Global control padding and spacing density tier.",
    control: { type: "inline-radio" },
    options: ["compact", "comfortable", "spacious"],
    table: { category: "5. Geometry Scale" },
  },
  concentricRadius: {
    description: "Automatically compute nested child radii from parent radius minus padding.",
    control: { type: "boolean" },
    table: { category: "5. Geometry Scale" },
  },
  concentricRadiusFloor: {
    description: "Smallest radius in pixels that concentric nesting may produce.",
    control: { type: "range", min: 0, max: 16, step: 1 },
    table: { category: "5. Geometry Scale" },
  },
  opticalIconPadding: {
    description: "Trim the padding on the icon side of buttons so labels look centered.",
    control: { type: "boolean" },
    table: { category: "5. Geometry Scale" },
  },
  touchTargetMin: {
    description: "Minimum interactive hit target size in pixels.",
    control: { type: "range", min: 32, max: 64, step: 2 },
    table: { category: "5. Geometry Scale" },
  },
  controlHeightRatio: {
    description: "Scale factor applied to the uniform control height ladder (xs–xl).",
    control: { type: "range", min: 0.5, max: 2, step: 0.05 },
    table: { category: "5. Geometry Scale" },
  },
  borderRadiusCap: {
    description: "Maximum computed border radius in pixels before full pills.",
    control: { type: "number", min: 0, max: 9999, step: 1 },
    table: { category: "5. Geometry Scale" },
  },
  radiusMultiplier: {
    description: "Multiplier applied to geometry.radiusBase for preset or custom corner scaling.",
    control: { type: "range", min: 0, max: 3, step: 0.05 },
    table: { category: "5. Geometry Scale" },
  },

  // 6. Motion
  motionProfile: {
    description: "Named spring and duration personality profile.",
    control: { type: "select" },
    options: ["snappy", "fluid", "playful", "calm", "instant"],
    table: { category: "6. Motion" },
  },
  durationScale: {
    description: "Global multiplier for transition durations.",
    control: { type: "range", min: 0, max: 2.5, step: 0.1 },
    table: { category: "6. Motion" },
  },
  springMicroStiffness: {
    description: "Spring stiffness for micro interactions.",
    control: { type: "range", min: 100, max: 900, step: 10 },
    table: { category: "6. Motion" },
  },
  springMicroDamping: {
    description: "Spring damping for micro interactions.",
    control: { type: "range", min: 5, max: 80, step: 1 },
    table: { category: "6. Motion" },
  },
  springMicroMass: {
    description: "Spring mass for micro interactions.",
    control: { type: "range", min: 0.2, max: 3, step: 0.1 },
    table: { category: "6. Motion" },
  },
  springStandardStiffness: {
    description: "Spring stiffness for standard UI transitions.",
    control: { type: "range", min: 100, max: 900, step: 10 },
    table: { category: "6. Motion" },
  },
  springStandardDamping: {
    description: "Spring damping for standard UI transitions.",
    control: { type: "range", min: 5, max: 80, step: 1 },
    table: { category: "6. Motion" },
  },
  springStandardMass: {
    description: "Spring mass for standard UI transitions.",
    control: { type: "range", min: 0.2, max: 3, step: 0.1 },
    table: { category: "6. Motion" },
  },
  springExpressiveStiffness: {
    description: "Spring stiffness for expressive overlays and drawers.",
    control: { type: "range", min: 100, max: 900, step: 10 },
    table: { category: "6. Motion" },
  },
  springExpressiveDamping: {
    description: "Spring damping for expressive overlays and drawers.",
    control: { type: "range", min: 5, max: 80, step: 1 },
    table: { category: "6. Motion" },
  },
  springExpressiveMass: {
    description: "Spring mass for expressive overlays and drawers.",
    control: { type: "range", min: 0.2, max: 3, step: 0.1 },
    table: { category: "6. Motion" },
  },
  easingEnter: {
    description: "Cubic-bezier control points (x1,y1,x2,y2) for enter transitions.",
    control: { type: "text" },
    table: { category: "6. Motion" },
  },
  easingExit: {
    description: "Cubic-bezier control points (x1,y1,x2,y2) for exit transitions.",
    control: { type: "text" },
    table: { category: "6. Motion" },
  },
  easingStandard: {
    description: "Cubic-bezier control points (x1,y1,x2,y2) for standard transitions.",
    control: { type: "text" },
    table: { category: "6. Motion" },
  },
  reducedMotion: {
    description: "Behavior when prefers-reduced-motion is active.",
    control: { type: "inline-radio" },
    options: ["system", "fade", "instant"],
    table: { category: "6. Motion" },
  },
  layoutTransitions: {
    description: "Animate layout geometry changes automatically.",
    control: { type: "boolean" },
    table: { category: "6. Motion" },
  },
  atomicThemeSwitch: {
    description: "Switch light and dark in one frame, without transitions.",
    control: { type: "boolean" },
    table: { category: "6. Motion" },
  },
  pauseOffscreenAnimations: {
    description: "Pause looping animations while they are off screen.",
    control: { type: "boolean" },
    table: { category: "6. Motion" },
  },

  // 7. Interaction
  pressScale: {
    description: "Scale transform applied while pressing interactive surfaces.",
    control: { type: "range", min: 0.85, max: 1, step: 0.01 },
    table: { category: "7. Interaction" },
  },
  pressOpacity: {
    description: "Opacity applied while pressing interactive surfaces.",
    control: { type: "range", min: 0.5, max: 1, step: 0.02 },
    table: { category: "7. Interaction" },
  },
  pressEffect: {
    description: "Visual press feedback style.",
    control: { type: "select" },
    options: ["ripple", "tint", "specular-shift", "indent", "none"],
    table: { category: "7. Interaction" },
  },
  hoverLift: {
    description: "Vertical hover elevation shift in pixels.",
    control: { type: "range", min: 0, max: 8, step: 0.5 },
    table: { category: "7. Interaction" },
  },
  hoverGlow: {
    description: "Hover highlight glow intensity.",
    control: { type: "range", min: 0, max: 1, step: 0.05 },
    table: { category: "7. Interaction" },
  },
  hoverMagnetism: {
    description: "Subtle pointer attraction strength on hover.",
    control: { type: "range", min: 0, max: 1, step: 0.05 },
    table: { category: "7. Interaction" },
  },
  focusRingWidth: {
    description: "Focus ring outline thickness in pixels.",
    control: { type: "range", min: 1, max: 6, step: 0.5 },
    table: { category: "7. Interaction" },
  },
  focusRingOffset: {
    description: "Gap between component border and focus ring in pixels.",
    control: { type: "range", min: -8, max: 12, step: 0.5 },
    table: { category: "7. Interaction" },
  },
  focusRingStyle: {
    description: "Focus indicator visual rendering style.",
    control: { type: "inline-radio" },
    options: ["solid", "glow", "double"],
    table: { category: "7. Interaction" },
  },
  focusRingVisibility: {
    description: "When focus rings are displayed.",
    control: { type: "inline-radio" },
    options: ["keyboard-only", "always"],
    table: { category: "7. Interaction" },
  },
  disabledOpacity: {
    description: "Opacity of disabled controls.",
    control: { type: "range", min: 0.2, max: 1, step: 0.05 },
    table: { category: "7. Interaction" },
  },
  hapticsIntensity: {
    description: "Haptic feedback intensity level.",
    control: { type: "inline-radio" },
    options: ["none", "subtle", "standard", "crisp"],
    table: { category: "7. Interaction" },
  },
  audioProfile: {
    description: "Sound feedback profile for interaction cues.",
    control: { type: "inline-radio" },
    options: ["none", "subtle", "tactile"],
    table: { category: "7. Interaction" },
  },
  gesturesEnabled: {
    description: "Enable touch and pointer gesture recognizers globally.",
    control: { type: "boolean" },
    table: { category: "7. Interaction" },
  },
  gesturesSwipeThresholdPx: {
    description: "Minimum pointer travel in pixels before a swipe commits.",
    control: { type: "range", min: 16, max: 240, step: 4 },
    table: { category: "7. Interaction" },
  },
  gesturesSwipeVelocityPxPerSec: {
    description: "Minimum flick velocity in px/s required for a fast swipe.",
    control: { type: "range", min: 100, max: 2000, step: 20 },
    table: { category: "7. Interaction" },
  },
  gesturesLongPressDelayMs: {
    description: "Hold duration in milliseconds to trigger a long-press gesture.",
    control: { type: "range", min: 200, max: 1500, step: 20 },
    table: { category: "7. Interaction" },
  },
  gesturesDoubleTapWindowMs: {
    description: "Maximum interval in milliseconds between consecutive taps for double-tap.",
    control: { type: "range", min: 150, max: 600, step: 10 },
    table: { category: "7. Interaction" },
  },
  gesturesPinchZoom: {
    description: "Enable pinch-to-zoom and wheel zoom gestures on media and map surfaces.",
    control: { type: "boolean" },
    table: { category: "7. Interaction" },
  },
  gesturesRubberBand: {
    description: "Enable elastic rubber-band resistance beyond scroll and drag bounds.",
    control: { type: "boolean" },
    table: { category: "7. Interaction" },
  },
  gesturesPullToRefresh: {
    description: "Enable pull-to-refresh gesture on supported feed and notification surfaces.",
    control: { type: "boolean" },
    table: { category: "7. Interaction" },
  },
  dragAndDropEnabled: {
    description: "Enable drag-and-drop reordering and reparenting globally.",
    control: { type: "boolean" },
    table: { category: "7. Interaction" },
  },
  dragAndDropActivationDistancePx: {
    description: "Pointer movement threshold in pixels before a drag session begins.",
    control: { type: "range", min: 0, max: 32, step: 1 },
    table: { category: "7. Interaction" },
  },
  dragAndDropTouchLongPressToDrag: {
    description: "Require a long-press before initiating drag on touch devices.",
    control: { type: "boolean" },
    table: { category: "7. Interaction" },
  },
  dragAndDropDropPreviewStyle: {
    description: "Visual indicator rendered at candidate drop targets.",
    control: { type: "inline-radio" },
    options: ["line", "ghost", "slot"],
    table: { category: "7. Interaction" },
  },
  dragAndDropAutoScrollEdgePx: {
    description: "Edge proximity zone in pixels that triggers auto-scroll while dragging.",
    control: { type: "range", min: 0, max: 160, step: 4 },
    table: { category: "7. Interaction" },
  },
  resizingEnabled: {
    description: "Enable interactive split, drawer, sidebar, textarea, and column resizing.",
    control: { type: "boolean" },
    table: { category: "7. Interaction" },
  },
  resizingHandleHitWidthPx: {
    description: "Interactive hit area width in pixels for resize handles.",
    control: { type: "range", min: 4, max: 24, step: 1 },
    table: { category: "7. Interaction" },
  },
  resizingSnapToGridPx: {
    description: "Optional pixel grid increment for snapping resize dimensions (0 = free).",
    control: { type: "range", min: 0, max: 64, step: 2 },
    table: { category: "7. Interaction" },
  },
  resizingDoubleClickReset: {
    description: "Allow double-clicking a resize handle to reset or auto-fit.",
    control: { type: "boolean" },
    table: { category: "7. Interaction" },
  },
  resizingShowDimensionHud: {
    description: "Display a live dimension readout HUD while dragging resize handles.",
    control: { type: "boolean" },
    table: { category: "7. Interaction" },
  },
  scrubbingEnabled: {
    description: "Enable pointer scrubbing on numeric, temporal, rating, and toggle controls.",
    control: { type: "boolean" },
    table: { category: "7. Interaction" },
  },
  scrubbingSensitivity: {
    description: "Global pointer scrubbing speed multiplier.",
    control: { type: "range", min: 0.25, max: 4, step: 0.05 },
    table: { category: "7. Interaction" },
  },
  scrubbingFineMultiplier: {
    description: "Precision multiplier applied when holding Alt/Option during scrubbing.",
    control: { type: "range", min: 0.01, max: 1, step: 0.01 },
    table: { category: "7. Interaction" },
  },
  scrubbingCoarseMultiplier: {
    description: "Accelerated multiplier applied when holding Shift during scrubbing.",
    control: { type: "range", min: 1, max: 100, step: 1 },
    table: { category: "7. Interaction" },
  },
  scrubbingHoldRepeatDelayMs: {
    description: "Initial hold delay in milliseconds before stepper repeat begins.",
    control: { type: "range", min: 150, max: 1000, step: 10 },
    table: { category: "7. Interaction" },
  },
  scrubbingHoldRepeatIntervalMs: {
    description: "Repeat cadence in milliseconds while holding a stepper button.",
    control: { type: "range", min: 25, max: 300, step: 5 },
    table: { category: "7. Interaction" },
  },
  pressDragSlopPx: {
    description: "Pointer travel in pixels before a press turns into a drag.",
    control: { type: "range", min: 0, max: 24, step: 1 },
    table: { category: "7. Interaction" },
  },
  pressTouchSyntheticMouseDelayMs: {
    description: "Time in milliseconds after a touch in which all other controls ignore clicks.",
    control: { type: "range", min: 0, max: 1000, step: 20 },
    table: { category: "7. Interaction" },
  },
  menuOpenOnPointerDown: {
    description: "Open menus on pointer down instead of on click.",
    control: { type: "boolean" },
    table: { category: "7. Interaction" },
  },
  overlayOutsidePressMode: {
    description: "Whether the press that dismisses an overlay also reaches the page.",
    control: { type: "inline-radio" },
    options: ["pass-through", "consume"],
    table: { category: "7. Interaction" },
  },
  shortcutsEnabled: {
    description: "Enable keyboard shortcuts globally.",
    control: { type: "boolean" },
    table: { category: "7. Interaction" },
  },
  shortcutsChordTimeoutMs: {
    description: "Time in milliseconds to finish a multi-key shortcut.",
    control: { type: "range", min: 200, max: 3000, step: 50 },
    table: { category: "7. Interaction" },
  },
  diagnostics: {
    description: "Log accessibility and usage warnings in development.",
    control: { type: "boolean" },
    table: { category: "7. Interaction" },
  },

  // 8. Layout
  breakpointSm: {
    description: "Small responsive breakpoint width in pixels.",
    control: { type: "number", min: 320, max: 1200, step: 16 },
    table: { category: "8. Layout" },
  },
  breakpointMd: {
    description: "Medium responsive breakpoint width in pixels.",
    control: { type: "number", min: 480, max: 1400, step: 16 },
    table: { category: "8. Layout" },
  },
  breakpointLg: {
    description: "Large responsive breakpoint width in pixels.",
    control: { type: "number", min: 768, max: 1800, step: 16 },
    table: { category: "8. Layout" },
  },
  breakpointXl: {
    description: "Extra-large responsive breakpoint width in pixels.",
    control: { type: "number", min: 1024, max: 2200, step: 16 },
    table: { category: "8. Layout" },
  },
  breakpointXxl: {
    description: "2XL responsive breakpoint width in pixels.",
    control: { type: "number", min: 1280, max: 2800, step: 16 },
    table: { category: "8. Layout" },
  },
  direction: {
    description: "Document reading and layout direction.",
    control: { type: "inline-radio" },
    options: ["ltr", "rtl", "auto"],
    table: { category: "8. Layout" },
  },
  safeArea: {
    description: "Safe-area inset handling mode.",
    control: { type: "inline-radio" },
    options: ["auto", "none"],
    table: { category: "8. Layout" },
  },
  zIndexSticky: {
    description: "Z-index layer for sticky headers and bars.",
    control: { type: "number" },
    table: { category: "8. Layout" },
  },
  zIndexDropdown: {
    description: "Z-index layer for dropdown menus.",
    control: { type: "number" },
    table: { category: "8. Layout" },
  },
  zIndexOverlay: {
    description: "Z-index layer for overlay backdrops.",
    control: { type: "number" },
    table: { category: "8. Layout" },
  },
  zIndexModal: {
    description: "Z-index layer for modals and dialogs.",
    control: { type: "number" },
    table: { category: "8. Layout" },
  },
  zIndexPopover: {
    description: "Z-index layer for popovers and hover cards.",
    control: { type: "number" },
    table: { category: "8. Layout" },
  },
  zIndexToast: {
    description: "Z-index layer for toast notifications.",
    control: { type: "number" },
    table: { category: "8. Layout" },
  },
  zIndexTooltip: {
    description: "Z-index layer for tooltips.",
    control: { type: "number" },
    table: { category: "8. Layout" },
  },
  scrollbar: {
    description: "Scrollbar styling treatment inside ScrollArea.",
    control: { type: "inline-radio" },
    options: ["native", "overlay-thin", "hidden"],
    table: { category: "8. Layout" },
  },
  adaptivePresentation: {
    description: "Platform-adaptive overlay presentation mode.",
    control: { type: "inline-radio" },
    options: ["auto", "web-style", "native-style"],
    table: { category: "8. Layout" },
  },
  cssLayer: {
    description: "Name of the CSS cascade layer that holds the generated styles.",
    control: { type: "text" },
    table: { category: "8. Layout" },
  },
  topLayer: {
    description: "Show overlays in the browser top layer.",
    control: { type: "boolean" },
    table: { category: "8. Layout" },
  },
  anchorPositioning: {
    description: "Use CSS anchor positioning where supported, or always JavaScript.",
    control: { type: "inline-radio" },
    options: ["hybrid", "js-only"],
    table: { category: "8. Layout" },
  },
  containerQueries: {
    description: "Adapt components to their container instead of the viewport.",
    control: { type: "boolean" },
    table: { category: "8. Layout" },
  },

  // 9. Icons
  iconStrokeWidth: {
    description: "Default SVG stroke width for structural icons.",
    control: { type: "range", min: 1, max: 3, step: 0.25 },
    table: { category: "9. Icons" },
  },
  iconLineCap: {
    description: "SVG stroke line cap style for icons.",
    control: { type: "inline-radio" },
    options: ["round", "square"],
    table: { category: "9. Icons" },
  },
  iconOpticalWeightMatch: {
    description: "Scale icon stroke weight optically with adjacent typography.",
    control: { type: "boolean" },
    table: { category: "9. Icons" },
  },
  iconDefaultSize: {
    description: "Default icon pixel dimension.",
    control: { type: "range", min: 12, max: 32, step: 2 },
    table: { category: "9. Icons" },
  },
  iconAutoMirrorDirectional: {
    description: "Mirror arrows and chevrons in right-to-left layouts.",
    control: { type: "boolean" },
    table: { category: "9. Icons" },
  },

  // 10. Component Defaults
  defaultButtonEmphasis: {
    description: "Default emphasis variant for Button components.",
    control: { type: "select" },
    options: [...emphasisArgOptions],
    table: { category: "10. Component Defaults" },
  },
  defaultButtonShape: {
    description: "Default corner shape for Button components.",
    control: { type: "inline-radio" },
    options: ["rounded", "pill", "sharp"],
    table: { category: "10. Component Defaults" },
  },
  defaultButtonFontWeight: {
    description: "Default font weight for Button labels.",
    control: { type: "inline-radio" },
    options: ["regular", "medium", "semibold", "bold"],
    table: { category: "10. Component Defaults" },
  },
  defaultButtonTextTransform: {
    description: "Default text transform for Button labels.",
    control: { type: "inline-radio" },
    options: ["none", "uppercase"],
    table: { category: "10. Component Defaults" },
  },
  defaultInputEmphasis: {
    description: "Default emphasis variant for form input controls.",
    control: { type: "select" },
    options: [...emphasisArgOptions],
    table: { category: "10. Component Defaults" },
  },
  defaultInputShape: {
    description: "Default corner shape for form input controls.",
    control: { type: "inline-radio" },
    options: ["rounded", "pill", "sharp"],
    table: { category: "10. Component Defaults" },
  },
  defaultInputBorderless: {
    description: "Render form input controls without a visible outer border by default.",
    control: { type: "boolean" },
    table: { category: "10. Component Defaults" },
  },
  defaultInputFill: {
    description: "Surface fill token painted behind outlined form input controls.",
    control: { type: "inline-radio" },
    options: ["recessed", "surface"],
    table: { category: "10. Component Defaults" },
  },
  defaultCardEmphasis: {
    description: "Default emphasis variant for Card surfaces.",
    control: { type: "inline-radio" },
    options: ["soft", "outline", "glass"],
    table: { category: "10. Component Defaults" },
  },
  defaultCardTier: {
    description: "Default surface elevation tier for Card components.",
    control: { type: "inline-radio" },
    options: ["base", "raised", "recessed"],
    table: { category: "10. Component Defaults" },
  },
  defaultCardRadius: {
    description: "Default corner radius token for Card surfaces.",
    control: { type: "select" },
    options: ["none", "xs", "sm", "md", "lg", "xl"],
    table: { category: "10. Component Defaults" },
  },
  defaultBadgeEmphasis: {
    description: "Default emphasis variant for Badge indicators.",
    control: { type: "inline-radio" },
    options: ["solid", "soft", "outline"],
    table: { category: "10. Component Defaults" },
  },
  defaultBadgeShape: {
    description: "Default corner shape for Badge indicators.",
    control: { type: "inline-radio" },
    options: ["pill", "rounded", "sharp"],
    table: { category: "10. Component Defaults" },
  },
  defaultBadgeTextTransform: {
    description: "Default text transform for Badge labels.",
    control: { type: "inline-radio" },
    options: ["none", "uppercase"],
    table: { category: "10. Component Defaults" },
  },
  defaultTabsVariant: {
    description: "Default visual presentation variant for Tabs.",
    control: { type: "select" },
    options: ["underline", "pill", "segmented", "glass"],
    table: { category: "10. Component Defaults" },
  },
  defaultAvatarShape: {
    description: "Default corner shape for Avatar frames.",
    control: { type: "inline-radio" },
    options: ["circle", "rounded", "square"],
    table: { category: "10. Component Defaults" },
  },
  defaultSheetBackdropBlur: {
    description: "Apply backdrop blur behind modal and sheet overlays by default.",
    control: { type: "boolean" },
    table: { category: "10. Component Defaults" },
  },
  defaultToastPosition: {
    description: "Default viewport anchor position for Toast notifications.",
    control: { type: "select" },
    options: ["top-start", "top-center", "top-end", "bottom-start", "bottom-center", "bottom-end"],
    table: { category: "10. Component Defaults" },
  },
  defaultSwitchShape: {
    description: "Default track and thumb shape for Switch controls.",
    control: { type: "inline-radio" },
    options: ["pill", "rounded", "sharp"],
    table: { category: "10. Component Defaults" },
  },
  defaultChipShape: {
    description: "Default corner shape for Chip.",
    control: { type: "inline-radio" },
    options: ["pill", "rounded", "sharp"],
    table: { category: "10. Component Defaults" },
  },
  defaultLinkTone: {
    description: "Default color tone for Link.",
    control: { type: "select" },
    options: ["neutral", "brand", "secondary", "accent", "success", "warning", "danger", "info"],
    table: { category: "10. Component Defaults" },
  },
  defaultLinkUnderline: {
    description: "When links show their underline.",
    control: { type: "inline-radio" },
    options: ["always", "hover", "none"],
    table: { category: "10. Component Defaults" },
  },
  defaultFirstDayOfWeek: {
    description: "Starting weekday for Calendar and DatePicker grids.",
    control: {
      type: "select",
      labels: {
        0: "Sunday",
        1: "Monday",
        2: "Tuesday",
        3: "Wednesday",
        4: "Thursday",
        5: "Friday",
        6: "Saturday",
      },
    },
    options: [0, 1, 2, 3, 4, 5, 6],
    table: { category: "10. Component Defaults" },
  },
  tokenButtonRadius: {
    description: "Tier-3 CSS radius override for Button surfaces (for example, 10px).",
    control: { type: "text" },
    table: { category: "10. Component Defaults" },
  },
  tokenInputRadius: {
    description: "Tier-3 CSS radius override for Input surfaces (for example, 10px).",
    control: { type: "text" },
    table: { category: "10. Component Defaults" },
  },
  tokenCardRadius: {
    description: "Tier-3 CSS radius override for Card containers (for example, 16px).",
    control: { type: "text" },
    table: { category: "10. Component Defaults" },
  },
  tokenModalRadius: {
    description: "Tier-3 CSS radius override for Modal surfaces (for example, 16px).",
    control: { type: "text" },
    table: { category: "10. Component Defaults" },
  },
  tokenPopoverRadius: {
    description: "Tier-3 CSS radius override for Popover surfaces (for example, 12px).",
    control: { type: "text" },
    table: { category: "10. Component Defaults" },
  },
  tokenToastRadius: {
    description: "Tier-3 CSS radius override for Toast notifications (for example, 12px).",
    control: { type: "text" },
    table: { category: "10. Component Defaults" },
  },
  defaultToastStacked: {
    description: "Collapse toasts into a stack that expands on hover.",
    control: { type: "boolean" },
    table: { category: "10. Component Defaults" },
  },
  defaultToastHotkey: {
    description: "Key that moves focus to the toast region.",
    control: { type: "text" },
    table: { category: "10. Component Defaults" },
  },
  defaultDateSegmented: {
    description: "Edit DatePicker values segment by segment.",
    control: { type: "boolean" },
    table: { category: "10. Component Defaults" },
  },
  defaultDateCalendar: {
    description: "Calendar system for dates (for example, gregory or buddhist).",
    control: { type: "text" },
    table: { category: "10. Component Defaults" },
  },
  defaultDateTimeZone: {
    description:
      "IANA time zone for dates (for example, Europe/Paris). Empty uses the system zone.",
    control: { type: "text" },
    table: { category: "10. Component Defaults" },
  },
  defaultTooltipWarmupDelayMs: {
    description: "Hover time in milliseconds before the first tooltip opens.",
    control: { type: "range", min: 0, max: 2000, step: 50 },
    table: { category: "10. Component Defaults" },
  },
  defaultTooltipCooldownMs: {
    description: "Time in milliseconds in which the next tooltip opens at once.",
    control: { type: "range", min: 0, max: 2000, step: 50 },
    table: { category: "10. Component Defaults" },
  },
  defaultSelectNativeProgressive: {
    description: "Use the browser's customizable select where supported.",
    control: { type: "boolean" },
    table: { category: "10. Component Defaults" },
  },
  defaultFormFieldValidationMode: {
    description: "When FormField shows validation messages.",
    control: { type: "select" },
    options: ["onBlur", "onChange", "onSubmit", "eager"],
    table: { category: "10. Component Defaults" },
  },
  tokenButtonBg: {
    description: "Tier-3 background override for primary buttons (for example, #122645).",
    control: { type: "text" },
    table: { category: "10. Component Defaults" },
  },
  tokenInputBg: {
    description: "Tier-3 background override for form fields (for example, #FFFFFF).",
    control: { type: "text" },
    table: { category: "10. Component Defaults" },
  },
  tokenCardBg: {
    description: "Tier-3 background override for cards (for example, #FFFFFF).",
    control: { type: "text" },
    table: { category: "10. Component Defaults" },
  },
};
