import { defaultStorybookConfig } from "./default_storybook_config.ts";

import type { WelcomePresetCard } from "../types/welcome_preset_card.js";

export const welcomeShowcasePresets: readonly WelcomePresetCard[] = [
  {
    id: "voloux-uniform",
    label: "Voloux Uniform",
    category: "foundation",
    tagline:
      "Official Voloux Light foundation: cool slate surfaces, deep navy actions, and warm gold accents",
    config: defaultStorybookConfig,
  },
  {
    id: "voloux-uniform-dark",
    label: "Voloux Uniform Dark",
    category: "foundation",
    tagline:
      "Tonal-lift dark slate architecture with luminous steel-blue actions and warm ivory ink",
    config: {
      ...defaultStorybookConfig,
      color: { ...defaultStorybookConfig.color, scheme: "dark" },
    },
  },
  {
    id: "voloux-workbench",
    label: "Voloux Workbench",
    category: "foundation",
    tagline:
      "Compact high-density Voloux configuration engineered for data grids, telemetry, and operations",
    config: {
      ...defaultStorybookConfig,
      preset: "flat",
      geometry: { spacingUnit: 4, radiusBase: 6 },
      geometryScale: {
        density: "compact",
        concentricRadius: true,
        concentricRadiusFloor: 4,
        opticalIconPadding: true,
        touchTargetMin: 44,
        controlHeightRatio: 0.85,
        radiusMultiplier: 1,
        borderRadiusCap: 999,
      },
      surface: {
        material: "matte",
        refraction: { specularIntensity: 0, fresnelEdge: 0, lightAngle: 135 },
        border: { width: 1, style: "solid", opacity: 1, colorMode: "subtle" },
        elevation: { model: "none", intensity: 0, offsetScale: 1, shadowTint: "neutral" },
      },
      motion: { profile: "snappy" },
    },
  },
  {
    id: "voloux-high-contrast",
    label: "Voloux High Contrast",
    category: "foundation",
    tagline:
      "WCAG AAA and APCA-strict accessibility profile with bold structural borders and always-visible focus rings",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "high-contrast",
      palette: { brand: "#122645", neutral: "#56606D" },
      typography: {
        fontFamily: { sans: ["Inter", "system-ui", "-apple-system", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      color: { scheme: "light", contrast: "high", preserveBrandSeed: true },
      typographyScale: {
        fontFamily: {
          display: ["Audiowide", "Inter", "system-ui", "sans-serif"],
          mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"],
        },
        roles: { body: "sans", heading: "display", ui: "sans" },
        tabularNumerals: true,
      },
    },
  },
  {
    id: "liquid-glass",
    label: "Liquid Glass",
    category: "preset",
    tagline:
      "Refractive translucent glass with specular Fresnel rim and APCA-strict contrast enforcement",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "liquid-glass",
      palette: { brand: "#122645", neutral: "#56606D" },
      typography: {
        fontFamily: { sans: ["Inter", "system-ui", "-apple-system", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 12 },
      color: { scheme: "light", contrast: "apca-strict", semantic: { accent: "#D6A021" } },
    },
  },
  {
    id: "bento",
    label: "Bento",
    category: "preset",
    tagline:
      "Modular dark dashboard architecture with top-lit 1px specular hairlines and crisp separation",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "bento",
      palette: { brand: "#122645", neutral: "#56606D" },
      typography: {
        fontFamily: { sans: ["Inter", "system-ui", "-apple-system", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      color: {
        scheme: "dark",
        contrast: "standard",
        brand: { light: "#122645", dark: "#95B0D9" },
        semantic: { accent: "#D6A021" },
        preserveBrandSeed: true,
      },
    },
  },
  {
    id: "frosted-acrylic",
    label: "Frosted Acrylic",
    category: "preset",
    tagline: "Desktop-class frosted translucency with calibrated acrylic surface grain",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "frosted-acrylic",
      palette: { brand: "#122645", neutral: "#56606D" },
      typography: {
        fontFamily: { sans: ["Inter", "system-ui", "-apple-system", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 10 },
      color: { scheme: "light", contrast: "apca-strict", semantic: { accent: "#D6A021" } },
    },
  },
  {
    id: "editorial",
    label: "Editorial",
    category: "preset",
    tagline:
      "Archival Swiss publication typography with serif hierarchy and restrained structural rules",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "editorial",
      palette: { brand: "#122645", neutral: "#56606D" },
      typography: {
        fontFamily: { sans: ["Inter", "system-ui", "-apple-system", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 6 },
      color: { scheme: "light", contrast: "standard", preserveBrandSeed: true },
    },
  },
  {
    id: "flat",
    label: "Flat Planar",
    category: "preset",
    tagline: "Zero-shadow planar surfaces with 1px structural borders and snappy motion response",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#122645", neutral: "#56606D" },
      typography: {
        fontFamily: { sans: ["Inter", "system-ui", "-apple-system", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      color: {
        scheme: "light",
        contrast: "standard",
        canvas: { light: "#E2E9F2", dark: "#161B23" },
        surface: { light: "#F7FAFE", dark: "#2B333E" },
        preserveBrandSeed: true,
      },
    },
  },
  {
    id: "terminal",
    label: "Developer Console",
    category: "preset",
    tagline:
      "High-contrast monospace operations interface engineered for engineering consoles and CLI tools",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "terminal",
      palette: { brand: "#95B0D9", neutral: "#56606D" },
      typography: {
        fontFamily: { sans: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"] },
        baseSize: 13,
      },
      geometry: { spacingUnit: 4, radiusBase: 4 },
      color: {
        scheme: "dark",
        contrast: "standard",
        semantic: { accent: "#D6A021", success: "#3B6E5C" },
        preserveBrandSeed: true,
      },
    },
  },
];
