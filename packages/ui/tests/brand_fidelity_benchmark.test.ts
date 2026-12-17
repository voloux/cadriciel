import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { ConfigController } from "../dist/config/index.js";
import {
  Avatar,
  Badge,
  Button,
  Card,
  Heading,
  Tabs,
  TextField,
  VolouxProvider,
} from "../dist/index.js";
import { SurfaceRecipeController } from "../dist/surface/index.web.js";
import {
  ColorSpaceController,
  ContrastGuardModel,
  TokenCompilerController,
} from "../dist/tokens/index.js";

import type { ResolvedVolouxConfig, VolouxConfig } from "../dist/config/index.js";
import type { SurfaceRecipe } from "../dist/surface/index.web.js";

type ControlShape = "pill" | "rounded" | "sharp";
type AvatarShapeTarget = "circle" | "rounded" | "square";
type FontRole = "sans" | "display" | "serif" | "mono";
type ElevationModel = ResolvedVolouxConfig["surface"]["elevation"]["model"];
type MotionProfile = ResolvedVolouxConfig["motion"]["profile"];
type PressEffect = ResolvedVolouxConfig["interaction"]["press"]["effect"];
type FocusRingStyle = ResolvedVolouxConfig["interaction"]["focusRing"]["style"];
type TabsVariant = ResolvedVolouxConfig["defaults"]["tabs"]["variant"];
type ButtonWeight = ResolvedVolouxConfig["defaults"]["button"]["fontWeight"];

interface BrandBenchmarkTarget {
  readonly scheme: "light" | "dark";
  readonly brandHex: string;
  readonly dualBrandHex?: { readonly light: string; readonly dark: string } | undefined;
  readonly foregroundHex?: string | undefined;
  readonly canvasHex: string;
  readonly surfaceHex?: string | undefined;
  readonly recessedHex?: string | undefined;
  readonly glassOpacity?: number | undefined;
  readonly glassBlur?: number | undefined;
  readonly glassSaturation?: number | undefined;
  readonly borderWidth: number;
  readonly borderHex?: string | undefined;
  readonly borderIsGlass?: boolean | undefined;
  readonly elevationModel: ElevationModel;
  readonly shadowTint?: "neutral" | "tone" | "foreground" | "brand" | undefined;
  readonly buttonShape: ControlShape;
  readonly inputShape: ControlShape;
  readonly badgeShape: ControlShape;
  readonly avatarShape: AvatarShapeTarget;
  readonly cardRadiusRange: { readonly min: number; readonly max: number };
  readonly compactControlMaxHeight?: number | undefined;
  readonly headingFontRole: FontRole;
  readonly uiFontRole: FontRole;
  readonly primarySansFont?: string | undefined;
  readonly headingLetterSpacing?: number | undefined;
  readonly headingTransform: "none" | "uppercase";
  readonly uiTransform: "none" | "uppercase";
  readonly buttonTransform: "none" | "uppercase";
  readonly cardEmphasis: "soft" | "outline" | "glass";
  readonly buttonEmphasis: "solid" | "soft" | "outline" | "ghost" | "glass";
  readonly buttonWeight: ButtonWeight;
  readonly badgeEmphasis: "solid" | "soft" | "outline";
  readonly inputEmphasis: "solid" | "soft" | "outline" | "ghost" | "glass";
  readonly tabsVariant: TabsVariant;
  readonly motionProfile: MotionProfile;
  readonly pressEffect: PressEffect;
  readonly focusRingStyle: FocusRingStyle;
}

interface BrandBenchmarkEntry {
  readonly id: string;
  readonly name: string;
  readonly config: VolouxConfig;
  readonly target: BrandBenchmarkTarget;
}

interface BrandAxisScores {
  readonly palette: number;
  readonly surfaces: number;
  readonly material: number;
  readonly geometry: number;
  readonly typography: number;
  readonly defaults: number;
  readonly motion: number;
  readonly total: number;
}

interface BrandEvaluation {
  readonly id: string;
  readonly name: string;
  readonly scores: BrandAxisScores;
  readonly brandActual: string;
  readonly brandDistance: number;
  readonly canvasActual: string;
  readonly cardBgActual: string;
  readonly cardBorderActual: string;
  readonly cardShadowActual: string;
  readonly notes: readonly string[];
}

const BRAND_BENCHMARKS: readonly BrandBenchmarkEntry[] = [
  {
    id: "apple-macos-tahoe",
    name: "Apple (macOS Tahoe)",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "liquid-glass",
      palette: { brand: "#007AFF", neutral: "#8E8E93" },
      typography: {
        fontFamily: { sans: ["-apple-system", "SF Pro Text", "Inter", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 14 },
      color: { scheme: "light", preserveBrandSeed: true, canvas: { light: "#F5F5F7" } },
      surface: { translucency: { opacity: 0.52, blur: 28, saturation: 1.85 } },
      defaults: {
        button: { emphasis: "solid", shape: "pill" },
        card: { emphasis: "glass" },
        tabs: { variant: "segmented" },
        badge: { emphasis: "soft", shape: "pill" },
        avatar: { shape: "circle" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#007AFF",
      canvasHex: "#F5F5F7",
      glassOpacity: 0.52,
      glassBlur: 28,
      glassSaturation: 1.85,
      borderWidth: 1,
      borderIsGlass: true,
      elevationModel: "ambient-glow",
      buttonShape: "pill",
      inputShape: "rounded",
      badgeShape: "pill",
      avatarShape: "circle",
      cardRadiusRange: { min: 16, max: 40 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "-apple-system",
      headingTransform: "none",
      uiTransform: "none",
      buttonTransform: "none",
      cardEmphasis: "glass",
      buttonEmphasis: "solid",
      buttonWeight: "semibold",
      badgeEmphasis: "soft",
      inputEmphasis: "glass",
      tabsVariant: "segmented",
      motionProfile: "fluid",
      pressEffect: "specular-shift",
      focusRingStyle: "glow",
    },
  },
  {
    id: "linear",
    name: "Linear",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "bento",
      palette: { brand: "#5E6AD2", neutral: "#8A8F98" },
      typography: { fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] }, baseSize: 14 },
      geometry: { spacingUnit: 4, radiusBase: 5 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#08090A" },
        surface: { dark: "#111214" },
        surfaceRecessed: { dark: "#0E0F12" },
        border: { dark: "#22242A" },
      },
      typographyScale: { headingLetterSpacing: -0.025 },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "medium" },
        card: { emphasis: "outline" },
        badge: { emphasis: "soft", shape: "rounded" },
        tabs: { variant: "segmented" },
        avatar: { shape: "rounded" },
      },
    },
    target: {
      scheme: "dark",
      brandHex: "#5E6AD2",
      canvasHex: "#08090A",
      surfaceHex: "#111214",
      recessedHex: "#0E0F12",
      borderWidth: 1,
      borderHex: "#22242A",
      elevationModel: "layered-shadow",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "rounded",
      avatarShape: "rounded",
      cardRadiusRange: { min: 6, max: 18 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Inter",
      headingLetterSpacing: -0.025,
      headingTransform: "none",
      uiTransform: "none",
      buttonTransform: "none",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "medium",
      badgeEmphasis: "soft",
      inputEmphasis: "soft",
      tabsVariant: "segmented",
      motionProfile: "snappy",
      pressEffect: "tint",
      focusRingStyle: "glow",
    },
  },
  {
    id: "stripe",
    name: "Stripe",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "elevated",
      palette: { brand: "#635BFF", neutral: "#425466" },
      typography: { fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] }, baseSize: 15 },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#F6F9FC" },
        surface: { light: "#FFFFFF" },
        foreground: { light: "#0A2540" },
        border: { light: "#E3E8EE" },
      },
      surface: { elevation: { model: "layered-shadow", intensity: 0.9, shadowTint: "brand" } },
      typographyScale: { headingLetterSpacing: -0.025, tabularNumerals: true },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "semibold" },
        card: { emphasis: "outline" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "underline" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#635BFF",
      foregroundHex: "#0A2540",
      canvasHex: "#F6F9FC",
      surfaceHex: "#FFFFFF",
      borderWidth: 1,
      borderHex: "#E3E8EE",
      elevationModel: "layered-shadow",
      shadowTint: "brand",
      buttonShape: "pill",
      inputShape: "rounded",
      badgeShape: "pill",
      avatarShape: "circle",
      cardRadiusRange: { min: 8, max: 16 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Inter",
      headingLetterSpacing: -0.025,
      headingTransform: "none",
      uiTransform: "none",
      buttonTransform: "none",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "semibold",
      badgeEmphasis: "soft",
      inputEmphasis: "soft",
      tabsVariant: "underline",
      motionProfile: "fluid",
      pressEffect: "tint",
      focusRingStyle: "solid",
    },
  },
  {
    id: "vercel-geist",
    name: "Vercel (Geist)",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "outlined",
      palette: { brand: "#171717", neutral: "#737373" },
      typography: {
        fontFamily: { sans: ["Geist", "Inter", "system-ui", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 10 },
      color: {
        scheme: "dark",
        brand: { light: "#171717", dark: "#FFFFFF" },
        canvas: { light: "#FFFFFF", dark: "#000000" },
        surface: { light: "#FFFFFF", dark: "#0A0A0A" },
        surfaceRecessed: { light: "#FAFAFA", dark: "#111111" },
        border: { light: "#EAEAEA", dark: "#2E2E2E" },
        preserveBrandSeed: true,
      },
      typographyScale: { headingLetterSpacing: -0.03 },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "medium" },
        card: { emphasis: "outline" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "underline" },
      },
    },
    target: {
      scheme: "dark",
      brandHex: "#FFFFFF",
      dualBrandHex: { light: "#171717", dark: "#FFFFFF" },
      canvasHex: "#000000",
      surfaceHex: "#0A0A0A",
      recessedHex: "#111111",
      borderWidth: 1,
      borderHex: "#2E2E2E",
      elevationModel: "none",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "pill",
      avatarShape: "circle",
      cardRadiusRange: { min: 4, max: 12 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Geist",
      headingLetterSpacing: -0.03,
      headingTransform: "none",
      uiTransform: "none",
      buttonTransform: "none",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "medium",
      badgeEmphasis: "soft",
      inputEmphasis: "outline",
      tabsVariant: "underline",
      motionProfile: "snappy",
      pressEffect: "tint",
      focusRingStyle: "double",
    },
  },
  {
    id: "notion",
    name: "Notion",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#2383E2", neutral: "#787774" },
      typography: {
        fontFamily: { sans: ["Inter", "-apple-system", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 6 },
      color: {
        scheme: "light",
        canvas: { light: "#FFFFFF" },
        surface: { light: "#FFFFFF", dark: "#202020" },
        surfaceRecessed: { light: "#F7F6F3", dark: "#252525" },
        border: { light: "#E9E9E7" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "medium" },
        card: { emphasis: "outline" },
        badge: { emphasis: "soft", shape: "rounded" },
        tabs: { variant: "underline" },
        avatar: { shape: "rounded" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#2383E2",
      canvasHex: "#FFFFFF",
      surfaceHex: "#FFFFFF",
      recessedHex: "#F7F6F3",
      borderWidth: 1,
      borderHex: "#E9E9E7",
      elevationModel: "none",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "rounded",
      avatarShape: "rounded",
      cardRadiusRange: { min: 4, max: 12 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Inter",
      headingTransform: "none",
      uiTransform: "none",
      buttonTransform: "none",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "medium",
      badgeEmphasis: "soft",
      inputEmphasis: "outline",
      tabsVariant: "underline",
      motionProfile: "snappy",
      pressEffect: "tint",
      focusRingStyle: "solid",
    },
  },
  {
    id: "spotify",
    name: "Spotify",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#1DB954", neutral: "#B3B3B3" },
      typography: {
        fontFamily: { sans: ["Circular Std", "Inter", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 10 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#121212" },
        surface: { dark: "#181818" },
        surfaceRecessed: { dark: "#242424" },
      },
      surface: { border: { width: 0 }, elevation: { model: "none", intensity: 0 } },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "bold" },
        input: { emphasis: "soft", shape: "pill" },
        card: { emphasis: "soft" },
        badge: { emphasis: "solid", shape: "pill" },
        tabs: { variant: "pill" },
        avatar: { shape: "circle" },
      },
    },
    target: {
      scheme: "dark",
      brandHex: "#1DB954",
      canvasHex: "#121212",
      surfaceHex: "#181818",
      recessedHex: "#242424",
      borderWidth: 0,
      elevationModel: "none",
      buttonShape: "pill",
      inputShape: "pill",
      badgeShape: "pill",
      avatarShape: "circle",
      cardRadiusRange: { min: 6, max: 16 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Circular Std",
      headingTransform: "none",
      uiTransform: "none",
      buttonTransform: "none",
      cardEmphasis: "soft",
      buttonEmphasis: "solid",
      buttonWeight: "bold",
      badgeEmphasis: "solid",
      inputEmphasis: "soft",
      tabsVariant: "pill",
      motionProfile: "snappy",
      pressEffect: "tint",
      focusRingStyle: "solid",
    },
  },
  {
    id: "discord",
    name: "Discord",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#5865F2", neutral: "#949BA4" },
      typography: {
        fontFamily: { sans: ["gg sans", "Inter", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 10 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#313338" },
        surface: { dark: "#383A40" },
        surfaceRecessed: { dark: "#2B2D31" },
        foreground: { dark: "#F2F3F5" },
      },
      surface: { border: { width: 0 }, elevation: { model: "none", intensity: 0 } },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "medium" },
        input: { emphasis: "soft", shape: "rounded" },
        card: { emphasis: "soft" },
        badge: { emphasis: "solid", shape: "pill" },
        tabs: { variant: "pill" },
        avatar: { shape: "circle" },
      },
    },
    target: {
      scheme: "dark",
      brandHex: "#5865F2",
      foregroundHex: "#F2F3F5",
      canvasHex: "#313338",
      surfaceHex: "#383A40",
      recessedHex: "#2B2D31",
      borderWidth: 0,
      elevationModel: "none",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "pill",
      avatarShape: "circle",
      cardRadiusRange: { min: 6, max: 16 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "gg sans",
      headingTransform: "none",
      uiTransform: "none",
      buttonTransform: "none",
      cardEmphasis: "soft",
      buttonEmphasis: "solid",
      buttonWeight: "medium",
      badgeEmphasis: "solid",
      inputEmphasis: "soft",
      tabsVariant: "pill",
      motionProfile: "snappy",
      pressEffect: "tint",
      focusRingStyle: "solid",
    },
  },
  {
    id: "duolingo",
    name: "Duolingo",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "soft",
      palette: { brand: "#58CC02", neutral: "#777777" },
      typography: {
        fontFamily: { sans: ["Nunito", "Inter", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#FFFFFF" },
        border: { light: "#E5E5E5" },
      },
      surface: {
        material: "matte",
        border: { width: 2, style: "solid", opacity: 1, colorMode: "subtle" },
        elevation: { model: "bottom-lip", intensity: 1, offsetScale: 1 },
      },
      motion: { profile: "playful" },
      defaults: {
        button: {
          emphasis: "solid",
          shape: "rounded",
          fontWeight: "bold",
          textTransform: "uppercase",
        },
        input: { emphasis: "outline", shape: "rounded" },
        card: { emphasis: "outline" },
        badge: { emphasis: "solid", shape: "pill" },
        tabs: { variant: "pill" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#58CC02",
      canvasHex: "#FFFFFF",
      surfaceHex: "#FFFFFF",
      borderWidth: 2,
      borderHex: "#E5E5E5",
      elevationModel: "bottom-lip",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "pill",
      avatarShape: "circle",
      cardRadiusRange: { min: 10, max: 24 },
      headingFontRole: "display",
      uiFontRole: "sans",
      primarySansFont: "Nunito",
      headingTransform: "none",
      uiTransform: "none",
      buttonTransform: "uppercase",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "bold",
      badgeEmphasis: "solid",
      inputEmphasis: "outline",
      tabsVariant: "pill",
      motionProfile: "playful",
      pressEffect: "tint",
      focusRingStyle: "glow",
    },
  },
  {
    id: "gumroad",
    name: "Gumroad",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "neo-brutalist",
      palette: { brand: "#FF90E8", neutral: "#000000" },
      typography: {
        fontFamily: { sans: ["Mabry Pro", "Inter", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 5 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#F4F4F0" },
        surface: { light: "#FFFFFF" },
        foreground: { light: "#000000" },
        border: { light: "#000000" },
      },
      surface: {
        border: { width: 2, style: "solid", opacity: 1, colorMode: "foreground" },
        elevation: { model: "hard-offset", intensity: 1, offsetScale: 1, shadowTint: "foreground" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "semibold" },
        card: { emphasis: "outline" },
        badge: { emphasis: "outline", shape: "pill" },
        tabs: { variant: "pill" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#FF90E8",
      foregroundHex: "#000000",
      canvasHex: "#F4F4F0",
      surfaceHex: "#FFFFFF",
      borderWidth: 2,
      borderHex: "#000000",
      elevationModel: "hard-offset",
      shadowTint: "foreground",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "pill",
      avatarShape: "circle",
      cardRadiusRange: { min: 2, max: 10 },
      headingFontRole: "display",
      uiFontRole: "sans",
      primarySansFont: "Mabry Pro",
      headingTransform: "none",
      uiTransform: "none",
      buttonTransform: "none",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "semibold",
      badgeEmphasis: "outline",
      inputEmphasis: "outline",
      tabsVariant: "pill",
      motionProfile: "playful",
      pressEffect: "indent",
      focusRingStyle: "double",
    },
  },
  {
    id: "teenage-engineering",
    name: "Teenage Engineering",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "skeuomorphic",
      palette: { brand: "#FF5500", neutral: "#6B6B66" },
      typography: { fontFamily: { sans: ["Inter", "Helvetica Neue", "sans-serif"] }, baseSize: 14 },
      geometry: { spacingUnit: 4, radiusBase: 4 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#E8E8E4" },
        surface: { light: "#F4F4F0" },
        surfaceRecessed: { light: "#DCDCD6" },
        border: { light: "#BDBDB6" },
      },
      typographyScale: {
        roles: { body: "sans", heading: "sans", ui: "mono" },
        headingTransform: "uppercase",
        uiTransform: "uppercase",
      },
      defaults: {
        button: {
          emphasis: "solid",
          shape: "rounded",
          fontWeight: "bold",
          textTransform: "uppercase",
        },
        card: { emphasis: "outline" },
        badge: { emphasis: "outline", shape: "sharp" },
        tabs: { variant: "segmented" },
        avatar: { shape: "square" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#FF5500",
      canvasHex: "#E8E8E4",
      surfaceHex: "#F4F4F0",
      recessedHex: "#DCDCD6",
      borderWidth: 1,
      borderHex: "#BDBDB6",
      elevationModel: "bevel-tactile",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "sharp",
      avatarShape: "square",
      cardRadiusRange: { min: 2, max: 8 },
      headingFontRole: "sans",
      uiFontRole: "mono",
      primarySansFont: "Inter",
      headingTransform: "uppercase",
      uiTransform: "uppercase",
      buttonTransform: "uppercase",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "bold",
      badgeEmphasis: "outline",
      inputEmphasis: "outline",
      tabsVariant: "segmented",
      motionProfile: "snappy",
      pressEffect: "indent",
      focusRingStyle: "solid",
    },
  },
  {
    id: "new-york-times",
    name: "The New York Times",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "editorial",
      palette: { brand: "#121212", neutral: "#666666" },
      typography: { fontFamily: { sans: ["Inter", "Helvetica Neue", "sans-serif"] }, baseSize: 16 },
      geometry: { spacingUnit: 4, radiusBase: 4 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#FFFFFF" },
        foreground: { light: "#121212" },
        border: { light: "#DFDFDF" },
      },
      typographyScale: {
        roles: { body: "serif", heading: "serif", ui: "sans" },
        headingLetterSpacing: -0.02,
      },
      defaults: {
        button: { emphasis: "solid", shape: "sharp", fontWeight: "semibold" },
        input: { emphasis: "outline", shape: "sharp" },
        card: { emphasis: "outline" },
        badge: { emphasis: "outline", shape: "sharp" },
        tabs: { variant: "underline" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#121212",
      foregroundHex: "#121212",
      canvasHex: "#FFFFFF",
      surfaceHex: "#FFFFFF",
      borderWidth: 1,
      borderHex: "#DFDFDF",
      elevationModel: "none",
      buttonShape: "sharp",
      inputShape: "sharp",
      badgeShape: "sharp",
      avatarShape: "circle",
      cardRadiusRange: { min: 0, max: 4 },
      headingFontRole: "serif",
      uiFontRole: "sans",
      primarySansFont: "Inter",
      headingLetterSpacing: -0.02,
      headingTransform: "none",
      uiTransform: "none",
      buttonTransform: "none",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "semibold",
      badgeEmphasis: "outline",
      inputEmphasis: "outline",
      tabsVariant: "underline",
      motionProfile: "calm",
      pressEffect: "tint",
      focusRingStyle: "solid",
    },
  },
  {
    id: "raycast",
    name: "Raycast",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "frosted-acrylic",
      palette: { brand: "#FF6363", neutral: "#9E9EA9" },
      typography: {
        fontFamily: { sans: ["Inter", "-apple-system", "system-ui", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#121214" },
        surface: { dark: "#1C1C21" },
      },
      surface: { translucency: { opacity: 0.72, blur: 24, saturation: 1.5, tintStrength: 0.08 } },
      typographyScale: { headingLetterSpacing: -0.02 },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "medium" },
        card: { emphasis: "glass" },
        badge: { emphasis: "soft", shape: "rounded" },
        tabs: { variant: "segmented" },
        avatar: { shape: "rounded" },
      },
    },
    target: {
      scheme: "dark",
      brandHex: "#FF6363",
      canvasHex: "#121214",
      glassOpacity: 0.72,
      glassBlur: 24,
      glassSaturation: 1.5,
      borderWidth: 1,
      borderIsGlass: true,
      elevationModel: "layered-shadow",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "rounded",
      avatarShape: "rounded",
      cardRadiusRange: { min: 8, max: 18 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Inter",
      headingLetterSpacing: -0.02,
      headingTransform: "none",
      uiTransform: "none",
      buttonTransform: "none",
      cardEmphasis: "glass",
      buttonEmphasis: "solid",
      buttonWeight: "medium",
      badgeEmphasis: "soft",
      inputEmphasis: "glass",
      tabsVariant: "segmented",
      motionProfile: "calm",
      pressEffect: "tint",
      focusRingStyle: "solid",
    },
  },
  {
    id: "github-primer",
    name: "GitHub (Primer)",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "outlined",
      palette: { brand: "#1F883D", neutral: "#656D76" },
      typography: {
        fontFamily: {
          sans: ["-apple-system", "BlinkMacSystemFont", "Segoe UI", "Inter", "sans-serif"],
        },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 10 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#FFFFFF", dark: "#0D1117" },
        surfaceRecessed: { light: "#F6F8FA", dark: "#161B22" },
        border: { light: "#D0D7DE", dark: "#30363D" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "semibold" },
        card: { emphasis: "outline" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "underline" },
        avatar: { shape: "circle" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#1F883D",
      canvasHex: "#FFFFFF",
      surfaceHex: "#FFFFFF",
      recessedHex: "#F6F8FA",
      borderWidth: 1,
      borderHex: "#D0D7DE",
      elevationModel: "none",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "pill",
      avatarShape: "circle",
      cardRadiusRange: { min: 4, max: 12 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "-apple-system",
      headingTransform: "none",
      uiTransform: "none",
      buttonTransform: "none",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "semibold",
      badgeEmphasis: "soft",
      inputEmphasis: "outline",
      tabsVariant: "underline",
      motionProfile: "snappy",
      pressEffect: "tint",
      focusRingStyle: "double",
    },
  },
  {
    id: "figma",
    name: "Figma",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#0D99FF", neutral: "#B3B3B3" },
      typography: { fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] }, baseSize: 13 },
      geometry: { spacingUnit: 4, radiusBase: 7 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#1E1E1E" },
        surface: { dark: "#2C2C2C" },
        surfaceRecessed: { dark: "#252525" },
        border: { dark: "#383838" },
      },
      geometryScale: { density: "compact", controlHeightRatio: 0.88 },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "medium" },
        card: { emphasis: "outline" },
        badge: { emphasis: "soft", shape: "rounded" },
        tabs: { variant: "segmented" },
        avatar: { shape: "rounded" },
      },
    },
    target: {
      scheme: "dark",
      brandHex: "#0D99FF",
      canvasHex: "#1E1E1E",
      surfaceHex: "#2C2C2C",
      recessedHex: "#252525",
      borderWidth: 1,
      borderHex: "#383838",
      elevationModel: "none",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "rounded",
      avatarShape: "rounded",
      cardRadiusRange: { min: 4, max: 12 },
      compactControlMaxHeight: 36,
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Inter",
      headingTransform: "none",
      uiTransform: "none",
      buttonTransform: "none",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "medium",
      badgeEmphasis: "soft",
      inputEmphasis: "outline",
      tabsVariant: "segmented",
      motionProfile: "snappy",
      pressEffect: "tint",
      focusRingStyle: "solid",
    },
  },
  {
    id: "airbnb",
    name: "Airbnb",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "elevated",
      palette: { brand: "#FF385C", neutral: "#717171" },
      typography: {
        fontFamily: { sans: ["Circular", "Inter", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 12 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#FFFFFF" },
        foreground: { light: "#222222" },
        border: { light: "#DDDDDD" },
      },
      typographyScale: { headingLetterSpacing: -0.02 },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "semibold" },
        input: { emphasis: "outline", shape: "pill" },
        card: { emphasis: "outline" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "pill" },
        avatar: { shape: "circle" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#FF385C",
      foregroundHex: "#222222",
      canvasHex: "#FFFFFF",
      surfaceHex: "#FFFFFF",
      borderWidth: 1,
      borderHex: "#DDDDDD",
      elevationModel: "layered-shadow",
      buttonShape: "pill",
      inputShape: "pill",
      badgeShape: "pill",
      avatarShape: "circle",
      cardRadiusRange: { min: 10, max: 24 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Circular",
      headingLetterSpacing: -0.02,
      headingTransform: "none",
      uiTransform: "none",
      buttonTransform: "none",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "semibold",
      badgeEmphasis: "soft",
      inputEmphasis: "outline",
      tabsVariant: "pill",
      motionProfile: "fluid",
      pressEffect: "tint",
      focusRingStyle: "solid",
    },
  },
  {
    id: "bloomberg-terminal",
    name: "Bloomberg Terminal",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "terminal",
      palette: { brand: "#FF9800", neutral: "#757575" },
      typography: {
        fontFamily: { sans: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"] },
        baseSize: 13,
      },
      geometry: { spacingUnit: 4, radiusBase: 0 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#000000" },
        surface: { dark: "#0A0A0A" },
        surfaceRecessed: { dark: "#050505" },
        foreground: { dark: "#FFB000" },
        border: { dark: "#FF9800" },
        semantic: { success: "#00C853", danger: "#FF3D00", info: "#29B6F6" },
      },
      geometryScale: { density: "compact", controlHeightRatio: 0.85 },
      typographyScale: {
        roles: { body: "mono", heading: "mono", ui: "mono" },
        headingTransform: "uppercase",
        uiTransform: "uppercase",
      },
      motion: { profile: "instant" },
      defaults: {
        button: {
          emphasis: "solid",
          shape: "sharp",
          fontWeight: "bold",
          textTransform: "uppercase",
        },
        input: { emphasis: "outline", shape: "sharp" },
        card: { emphasis: "outline" },
        badge: { emphasis: "outline", shape: "sharp" },
        tabs: { variant: "underline" },
        avatar: { shape: "square" },
      },
    },
    target: {
      scheme: "dark",
      brandHex: "#FF9800",
      foregroundHex: "#FFB000",
      canvasHex: "#000000",
      surfaceHex: "#0A0A0A",
      recessedHex: "#050505",
      borderWidth: 1,
      borderHex: "#FF9800",
      elevationModel: "none",
      buttonShape: "sharp",
      inputShape: "sharp",
      badgeShape: "sharp",
      avatarShape: "square",
      cardRadiusRange: { min: 0, max: 0 },
      compactControlMaxHeight: 36,
      headingFontRole: "mono",
      uiFontRole: "mono",
      primarySansFont: "JetBrains Mono",
      headingTransform: "uppercase",
      uiTransform: "uppercase",
      buttonTransform: "uppercase",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "bold",
      badgeEmphasis: "outline",
      inputEmphasis: "outline",
      tabsVariant: "underline",
      motionProfile: "instant",
      pressEffect: "tint",
      focusRingStyle: "double",
    },
  },
];

function oklchDistance(colorA: string, colorB: string): number {
  const a = ColorSpaceController.parseToOklch(colorA);
  const b = ColorSpaceController.parseToOklch(colorB);
  const radA = (a.h * Math.PI) / 180;
  const radB = (b.h * Math.PI) / 180;
  const a1 = a.c * Math.cos(radA);
  const b1 = a.c * Math.sin(radA);
  const a2 = b.c * Math.cos(radB);
  const b2 = b.c * Math.sin(radB);
  return Math.hypot(a.l - b.l, a1 - a2, b1 - b2);
}

function extractColorAlpha(colorStr: string): number {
  const rgbaMatch = /rgba\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*,\s*([\d.]+)\s*\)/.exec(colorStr);
  if (rgbaMatch?.[1] !== undefined) {
    return Number(rgbaMatch[1]);
  }
  const slashMatch = /\/\s*([\d.]+)\s*\)/.exec(colorStr);
  if (slashMatch?.[1] !== undefined) {
    return Number(slashMatch[1]);
  }
  return ColorSpaceController.parseToOklch(colorStr).alpha;
}

function decodeHtmlAttr(value: string): string {
  return value
    .replaceAll("&quot;", '"')
    .replaceAll("&#x27;", "'")
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">");
}

interface ParsedTag {
  readonly tagName: string;
  readonly attrs: ReadonlyMap<string, string>;
  readonly styles: ReadonlyMap<string, string>;
  readonly startIndex: number;
  readonly endIndex: number;
}

function parseStyleMap(styleValue: string): ReadonlyMap<string, string> {
  const map = new Map<string, string>();
  const declarations = styleValue.split(";");
  for (const decl of declarations) {
    const colonIndex = decl.indexOf(":");
    if (colonIndex <= 0) {
      continue;
    }
    const key = decl.slice(0, colonIndex).trim().toLowerCase();
    const val = decl.slice(colonIndex + 1).trim();
    if (key.length > 0) {
      map.set(key, val);
    }
  }
  return map;
}

function parseOpenTags(html: string): readonly ParsedTag[] {
  const tags: ParsedTag[] = [];
  const tagRegex = /<([a-zA-Z0-9-]+)([^>]*)>/g;
  let match = tagRegex.exec(html);
  while (match !== null) {
    const tagName = (match[1] ?? "").toLowerCase();
    const rawAttrs = match[2] ?? "";
    const attrs = new Map<string, string>();
    const attrRegex = /([a-zA-Z0-9:-]+)(?:="([^"]*)")?/g;
    let attrMatch = attrRegex.exec(rawAttrs);
    while (attrMatch !== null) {
      const attrName = (attrMatch[1] ?? "").toLowerCase();
      const attrVal = attrMatch[2] !== undefined ? decodeHtmlAttr(attrMatch[2]) : "";
      attrs.set(attrName, attrVal);
      attrMatch = attrRegex.exec(rawAttrs);
    }
    const styleStr = attrs.get("style") ?? "";
    tags.push({
      tagName,
      attrs,
      styles: parseStyleMap(styleStr),
      startIndex: match.index,
      endIndex: match.index + match[0].length,
    });
    match = tagRegex.exec(html);
  }
  return tags;
}

function findTagByTestId(tags: readonly ParsedTag[], testId: string): ParsedTag | undefined {
  return tags.find((tag) => tag.attrs.get("data-testid") === testId);
}

function findNextSurfaceAfter(
  tags: readonly ParsedTag[],
  anchor: ParsedTag,
): ParsedTag | undefined {
  return tags.find(
    (tag) => tag.startIndex > anchor.startIndex && tag.attrs.has("data-vx-emphasis"),
  );
}

function findPrecedingSurfaceBefore(
  tags: readonly ParsedTag[],
  anchor: ParsedTag,
  predicate: (tag: ParsedTag) => boolean,
): ParsedTag | undefined {
  let latest: ParsedTag | undefined;
  for (const tag of tags) {
    if (tag.startIndex >= anchor.startIndex) {
      break;
    }
    if (predicate(tag)) {
      latest = tag;
    }
  }
  return latest;
}

function parseCssPx(value: string | undefined): number {
  if (value === undefined) {
    return Number.NaN;
  }
  const trimmed = value.trim();
  if (trimmed === "0") {
    return 0;
  }
  const match = /^(-?[\d.]+)px$/i.exec(trimmed);
  if (match?.[1] !== undefined) {
    return Number(match[1]);
  }
  const numeric = Number(trimmed);
  return Number.isFinite(numeric) ? numeric : Number.NaN;
}

function parseCssEm(value: string | undefined): number {
  if (value === undefined) {
    return Number.NaN;
  }
  const match = /^(-?[\d.]+)em$/i.exec(value.trim());
  if (match?.[1] !== undefined) {
    return Number(match[1]);
  }
  if (value.trim() === "0") {
    return 0;
  }
  return Number.NaN;
}

function matchesControlShape(radiusPx: number, expected: ControlShape): boolean {
  if (!Number.isFinite(radiusPx)) {
    return false;
  }
  if (expected === "pill") {
    return radiusPx >= 999;
  }
  if (expected === "sharp") {
    return radiusPx === 0;
  }
  return radiusPx > 0 && radiusPx < 999;
}

function matchesAvatarShape(radiusPx: number, expected: AvatarShapeTarget): boolean {
  if (!Number.isFinite(radiusPx)) {
    return false;
  }
  if (expected === "circle") {
    return radiusPx >= 999;
  }
  if (expected === "square") {
    return radiusPx === 0;
  }
  return radiusPx > 0 && radiusPx < 999;
}

function matchesFontRole(
  fontFamily: string | undefined,
  role: FontRole,
  primarySansFont: string | undefined,
): boolean {
  if (fontFamily === undefined || fontFamily.length === 0) {
    return false;
  }
  const normalized = fontFamily.toLowerCase();
  if (role === "serif") {
    return (
      normalized.includes("serif") &&
      !normalized.endsWith("sans-serif") &&
      (normalized.includes("newsreader") ||
        normalized.includes("georgia") ||
        normalized.includes("palatino") ||
        normalized.includes("iowan"))
    );
  }
  if (role === "mono") {
    return (
      normalized.includes("mono") ||
      normalized.includes("jetbrains") ||
      normalized.includes("sfmono")
    );
  }
  if (role === "display") {
    return (
      normalized.includes("jakarta") ||
      normalized.includes("grotesk") ||
      normalized.includes("rounded") ||
      (primarySansFont !== undefined && normalized.includes(primarySansFont.toLowerCase()))
    );
  }
  if (primarySansFont !== undefined) {
    return normalized.includes(primarySansFont.toLowerCase());
  }
  return normalized.includes("sans-serif") || normalized.includes("system-ui");
}

function extractSpecularAngleDeg(gradient: string | null): number {
  if (gradient === null) {
    return Number.NaN;
  }
  const match = /linear-gradient\(\s*([\d.]+)deg/.exec(gradient);
  return match?.[1] !== undefined ? Number(match[1]) : Number.NaN;
}

function renderBrandMiniAppSsr(entry: BrandBenchmarkEntry): string {
  return DomTestController.renderSsr(
    createElement(
      VolouxProvider,
      { config: entry.config },
      createElement(
        Card,
        {
          testId: "bench-card",
          header: createElement(
            "div",
            undefined,
            createElement(Avatar, { name: entry.name, size: "md", testId: "bench-avatar" }),
            createElement(Heading, { level: 2, testId: "bench-heading" }, entry.name),
            createElement(Badge, { label: "Status", tone: "brand", testId: "bench-badge" }),
          ),
        },
        createElement(Tabs, {
          ariaLabel: `${entry.name} tabs`,
          testId: "bench-tabs",
          items: [
            { value: "overview", label: "Overview", content: "Overview panel" },
            { value: "details", label: "Details", content: "Details panel" },
          ],
        }),
        createElement(TextField, {
          ariaLabel: `${entry.name} field`,
          placeholder: "Search...",
          testId: "bench-input",
        }),
        createElement(Button, { testId: "bench-button" }, "Primary Action"),
      ),
    ),
  );
}

function scoreBrandBenchmark(entry: BrandBenchmarkEntry): BrandEvaluation {
  const { target } = entry;
  const resolved = ConfigController.resolve(entry.config);
  const tokens = TokenCompilerController.compile(resolved);
  const schemeTokens = target.scheme === "dark" ? tokens.dark : tokens.light;
  const guard = new ContrastGuardModel(resolved.color.contrast);
  const notes: string[] = [];

  const btnRecipe: SurfaceRecipe = SurfaceRecipeController.resolve(tokens, {
    tier: "raised",
    emphasis: resolved.defaults.button.emphasis,
    tone: "brand",
    state: "rest",
    scheme: target.scheme,
  });
  const btnPressRecipe: SurfaceRecipe = SurfaceRecipeController.resolve(tokens, {
    tier: "raised",
    emphasis: resolved.defaults.button.emphasis,
    tone: "brand",
    state: "press",
    scheme: target.scheme,
  });
  const btnFocusRecipe: SurfaceRecipe = SurfaceRecipeController.resolve(tokens, {
    tier: "raised",
    emphasis: resolved.defaults.button.emphasis,
    tone: "brand",
    state: "focus",
    focused: true,
    scheme: target.scheme,
  });
  const cardRecipe: SurfaceRecipe = SurfaceRecipeController.resolve(tokens, {
    tier: resolved.defaults.card.tier,
    emphasis: resolved.defaults.card.emphasis,
    tone: "neutral",
    state: "rest",
    scheme: target.scheme,
  });
  const floatingCardRecipe: SurfaceRecipe = SurfaceRecipeController.resolve(tokens, {
    tier: "floating",
    emphasis: resolved.defaults.card.emphasis,
    tone: "neutral",
    state: "rest",
    scheme: target.scheme,
  });
  const recessedRecipe: SurfaceRecipe = SurfaceRecipeController.resolve(tokens, {
    tier: "recessed",
    emphasis: resolved.defaults.input.emphasis,
    tone: "neutral",
    state: "rest",
    scheme: target.scheme,
  });

  // Render full mini-app via SSR and parse actual DOM attributes + inline styles
  const html = renderBrandMiniAppSsr(entry);
  const tags = parseOpenTags(html);

  const cardTag = findTagByTestId(tags, "bench-card");
  const headingTag = findTagByTestId(tags, "bench-heading");
  const badgeTag = findTagByTestId(tags, "bench-badge");
  const buttonHostTag = findTagByTestId(tags, "bench-button");
  const buttonSurfaceTag =
    buttonHostTag !== undefined ? findNextSurfaceAfter(tags, buttonHostTag) : undefined;
  const inputRootTag = findTagByTestId(tags, "bench-input-root");
  const inputSurfaceTag =
    inputRootTag !== undefined ? findNextSurfaceAfter(tags, inputRootTag) : undefined;
  const avatarDiscTag = findTagByTestId(tags, "bench-avatar-disc");
  const tabListTag = findTagByTestId(tags, "bench-tabs-tablist");
  const activeTabTag = findTagByTestId(tags, "bench-tabs-tab-overview");

  // ---------------------------------------------------------------------------
  // Axis 1: Palette & Brand Color Fidelity (20 pts)
  // ---------------------------------------------------------------------------
  let paletteScore = 0;
  const brandDistance = oklchDistance(btnRecipe.backgroundColor, target.brandHex);
  if (brandDistance <= 0.04) {
    paletteScore += 12;
  } else if (brandDistance <= 0.08) {
    paletteScore += 8;
    notes.push(`brand dist ${brandDistance.toFixed(4)} (>0.04)`);
  } else if (brandDistance <= 0.15) {
    paletteScore += 4;
    notes.push(`brand dist ${brandDistance.toFixed(4)} (>0.08)`);
  } else {
    notes.push(`brand dist ${brandDistance.toFixed(4)} (>0.15)`);
  }

  if (target.dualBrandHex !== undefined) {
    const lightBtn = SurfaceRecipeController.resolve(tokens, {
      tier: "raised",
      emphasis: "solid",
      tone: "brand",
      state: "rest",
      scheme: "light",
    });
    const darkBtn = SurfaceRecipeController.resolve(tokens, {
      tier: "raised",
      emphasis: "solid",
      tone: "brand",
      state: "rest",
      scheme: "dark",
    });
    const lightDist = oklchDistance(lightBtn.backgroundColor, target.dualBrandHex.light);
    const darkDist = oklchDistance(darkBtn.backgroundColor, target.dualBrandHex.dark);
    if (lightDist <= 0.04 && darkDist <= 0.04) {
      paletteScore += 4;
    } else if (lightDist <= 0.08 && darkDist <= 0.08) {
      paletteScore += 2;
      notes.push(
        `dual brand inversion partial (L=${lightDist.toFixed(3)}, D=${darkDist.toFixed(3)})`,
      );
    } else {
      notes.push(`dual brand inversion miss (L=${lightDist.toFixed(3)}, D=${darkDist.toFixed(3)})`);
    }
  } else if (target.foregroundHex !== undefined) {
    const fgDist = oklchDistance(schemeTokens.foreground, target.foregroundHex);
    if (fgDist <= 0.02) {
      paletteScore += 4;
    } else if (fgDist <= 0.05) {
      paletteScore += 2;
      notes.push(`fg dist ${fgDist.toFixed(4)}`);
    } else {
      notes.push(`fg dist ${fgDist.toFixed(4)} (>0.05)`);
    }
  } else {
    const fgCanvasWcag = guard.computeWcagRatio(schemeTokens.foreground, schemeTokens.canvas);
    if (fgCanvasWcag >= 7) {
      paletteScore += 4;
    } else if (fgCanvasWcag >= 4.5) {
      paletteScore += 2;
      notes.push(`fg/canvas contrast ${fgCanvasWcag}`);
    } else {
      notes.push(`fg/canvas contrast low (${fgCanvasWcag})`);
    }
  }

  if (guard.passes(btnRecipe.foregroundColor, btnRecipe.backgroundColor, "text")) {
    paletteScore += 4;
  } else if (guard.passes(btnRecipe.foregroundColor, btnRecipe.backgroundColor, "ui")) {
    paletteScore += 2;
    notes.push("onSolid contrast passes UI only");
  } else {
    notes.push(
      `onSolid contrast failed (${btnRecipe.foregroundColor} on ${btnRecipe.backgroundColor})`,
    );
  }

  // ---------------------------------------------------------------------------
  // Axis 2: Canvas & Surface Tier Hierarchy (20 pts)
  // ---------------------------------------------------------------------------
  let surfacesScore = 0;
  const canvasDist = oklchDistance(schemeTokens.canvas, target.canvasHex);
  if (canvasDist <= 0.015) {
    surfacesScore += 8;
  } else if (canvasDist <= 0.04) {
    surfacesScore += 4;
    notes.push(`canvas dist ${canvasDist.toFixed(4)}`);
  } else {
    notes.push(`canvas dist ${canvasDist.toFixed(4)} (>0.04)`);
  }

  if (target.glassOpacity !== undefined) {
    const actualAlpha = extractColorAlpha(cardRecipe.backgroundColor);
    const alphaDiff = Math.abs(actualAlpha - target.glassOpacity);
    if (alphaDiff <= 0.03) {
      surfacesScore += 8;
    } else if (alphaDiff <= 0.08) {
      surfacesScore += 4;
      notes.push(`glass alpha diff ${alphaDiff.toFixed(3)}`);
    } else {
      notes.push(`glass alpha mismatch (${actualAlpha} vs ${target.glassOpacity})`);
    }
  } else if (target.surfaceHex !== undefined) {
    const surfaceDist = oklchDistance(cardRecipe.backgroundColor, target.surfaceHex);
    if (surfaceDist <= 0.015) {
      surfacesScore += 8;
    } else if (surfaceDist <= 0.04) {
      surfacesScore += 4;
      notes.push(`surface dist ${surfaceDist.toFixed(4)}`);
    } else {
      notes.push(`surface dist ${surfaceDist.toFixed(4)} (>0.04)`);
    }
  }

  if (target.recessedHex !== undefined) {
    const recessedDist = oklchDistance(recessedRecipe.backgroundColor, target.recessedHex);
    if (recessedDist <= 0.015) {
      surfacesScore += 4;
    } else if (recessedDist <= 0.04) {
      surfacesScore += 2;
      notes.push(`recessed dist ${recessedDist.toFixed(4)}`);
    } else {
      notes.push(`recessed dist ${recessedDist.toFixed(4)} (>0.04)`);
    }
  } else if (target.glassOpacity !== undefined) {
    if (cardRecipe.backdropBlur > 0 && floatingCardRecipe.backdropBlur >= cardRecipe.backdropBlur) {
      surfacesScore += 4;
    } else {
      notes.push("glass tier blur progression failed");
    }
  } else {
    const hasTierSeparation =
      recessedRecipe.backgroundColor.length > 0 &&
      (schemeTokens.canvas !== cardRecipe.backgroundColor ||
        recessedRecipe.backgroundColor !== cardRecipe.backgroundColor ||
        cardRecipe.borderWidth > 0 ||
        cardRecipe.elevationShadowOpacity > 0);
    if (hasTierSeparation) {
      surfacesScore += 4;
    } else {
      notes.push("missing surface tier separation");
    }
  }

  // ---------------------------------------------------------------------------
  // Axis 3: Surface Material, Borders & Elevation (20 pts)
  // ---------------------------------------------------------------------------
  let materialScore = 0;
  const borderWidthMatch =
    target.borderWidth === 0
      ? cardRecipe.borderWidth === 0 && cardRecipe.borderStyle === "none"
      : cardRecipe.borderWidth === target.borderWidth;
  if (borderWidthMatch) {
    materialScore += 7;
  } else if (Math.abs(cardRecipe.borderWidth - target.borderWidth) <= 0.5) {
    materialScore += 3;
    notes.push(`borderWidth ${cardRecipe.borderWidth} vs ${target.borderWidth}`);
  } else {
    notes.push(`borderWidth mismatch (${cardRecipe.borderWidth} vs ${target.borderWidth})`);
  }

  if (target.borderWidth === 0) {
    if (cardRecipe.borderColor === "transparent") {
      materialScore += 5;
    } else {
      notes.push(`borderless expected transparent border, got ${cardRecipe.borderColor}`);
    }
  } else if (target.borderIsGlass === true) {
    const borderAlpha = extractColorAlpha(cardRecipe.borderColor);
    if (borderAlpha > 0 && borderAlpha < 0.8) {
      materialScore += 5;
    } else {
      notes.push(`glass border alpha out of range (${borderAlpha})`);
    }
  } else if (target.borderHex !== undefined) {
    const borderDist = oklchDistance(cardRecipe.borderColor, target.borderHex);
    if (borderDist <= 0.02) {
      materialScore += 5;
    } else if (borderDist <= 0.05) {
      materialScore += 2;
      notes.push(`border dist ${borderDist.toFixed(4)}`);
    } else {
      notes.push(`border dist ${borderDist.toFixed(4)} (>0.05)`);
    }
  }

  if (resolved.surface.elevation.model === target.elevationModel) {
    materialScore += 3;
  } else {
    notes.push(`elevation model ${resolved.surface.elevation.model} vs ${target.elevationModel}`);
  }

  let elevationPhysicsOk = false;
  if (target.elevationModel === "bottom-lip") {
    elevationPhysicsOk =
      cardRecipe.elevationShadowOffset.height > 0 &&
      cardRecipe.elevationShadowRadius === 0 &&
      btnPressRecipe.transformTranslateY > 0 &&
      btnPressRecipe.elevationShadowOffset.height === 0;
  } else if (target.elevationModel === "hard-offset") {
    elevationPhysicsOk =
      resolved.surface.elevation.shadowTint === target.shadowTint &&
      cardRecipe.elevationShadowOffset.width > 0 &&
      cardRecipe.elevationShadowOffset.height > 0 &&
      cardRecipe.elevationShadowRadius === 0 &&
      cardRecipe.boxShadow.toLowerCase().includes(schemeTokens.foreground.toLowerCase()) &&
      btnPressRecipe.transformTranslateX > 0 &&
      btnPressRecipe.transformTranslateY > 0;
  } else if (target.elevationModel === "bevel-tactile") {
    elevationPhysicsOk =
      cardRecipe.borderStyle === "bevel" &&
      cardRecipe.fresnelRimGradient !== null &&
      cardRecipe.boxShadow !== "none" &&
      btnPressRecipe.boxShadow.includes("inset");
  } else if (target.elevationModel === "ambient-glow" && target.glassBlur !== undefined) {
    elevationPhysicsOk =
      cardRecipe.backdropBlur === target.glassBlur &&
      cardRecipe.backdropSaturation === target.glassSaturation &&
      cardRecipe.specularGradient !== null &&
      cardRecipe.fresnelRimGradient !== null;
  } else if (target.elevationModel === "layered-shadow") {
    if (target.shadowTint === "brand") {
      elevationPhysicsOk =
        resolved.surface.elevation.shadowTint === "brand" &&
        cardRecipe.elevationShadowRadius > 0 &&
        !cardRecipe.boxShadow.includes("rgba(15, 23, 42");
    } else if (target.glassBlur !== undefined) {
      elevationPhysicsOk =
        cardRecipe.backdropBlur === target.glassBlur &&
        cardRecipe.backdropSaturation === target.glassSaturation &&
        cardRecipe.elevationShadowRadius > 0;
    } else {
      elevationPhysicsOk = cardRecipe.elevationShadowRadius > 0 && cardRecipe.boxShadow !== "none";
    }
  } else if (target.elevationModel === "none") {
    elevationPhysicsOk = cardRecipe.boxShadow === "none" && cardRecipe.elevationShadowRadius === 0;
  }

  if (elevationPhysicsOk) {
    materialScore += 5;
  } else {
    notes.push(`elevation physics check failed (${target.elevationModel})`);
  }

  // ---------------------------------------------------------------------------
  // Axis 4: Geometry, Radii & Control Shapes (15 pts)
  // ---------------------------------------------------------------------------
  let geometryScore = 0;
  const ssrBtnRadius = parseCssPx(buttonSurfaceTag?.styles.get("border-radius"));
  const ssrInputRadius = parseCssPx(inputSurfaceTag?.styles.get("border-radius"));
  const ssrBadgeRadius = parseCssPx(badgeTag?.styles.get("border-radius"));
  const ssrAvatarRadius = parseCssPx(avatarDiscTag?.styles.get("border-radius"));
  const ssrCardRadius = parseCssPx(cardTag?.styles.get("border-radius"));

  if (matchesControlShape(ssrBtnRadius, target.buttonShape)) {
    geometryScore += 3;
  } else {
    notes.push(`SSR button radius ${ssrBtnRadius}px != ${target.buttonShape}`);
  }

  if (matchesControlShape(ssrInputRadius, target.inputShape)) {
    geometryScore += 3;
  } else {
    notes.push(`SSR input radius ${ssrInputRadius}px != ${target.inputShape}`);
  }

  if (matchesControlShape(ssrBadgeRadius, target.badgeShape)) {
    geometryScore += 3;
  } else {
    notes.push(`SSR badge radius ${ssrBadgeRadius}px != ${target.badgeShape}`);
  }

  if (matchesAvatarShape(ssrAvatarRadius, target.avatarShape)) {
    geometryScore += 3;
  } else {
    notes.push(`SSR avatar radius ${ssrAvatarRadius}px != ${target.avatarShape}`);
  }

  const cardRadiusOk =
    Number.isFinite(ssrCardRadius) &&
    ssrCardRadius >= target.cardRadiusRange.min &&
    ssrCardRadius <= target.cardRadiusRange.max;
  let densityOk = true;
  if (target.compactControlMaxHeight !== undefined) {
    const ssrBtnHeight = parseCssPx(buttonSurfaceTag?.styles.get("min-height"));
    densityOk =
      resolved.geometry.density === "compact" &&
      Number.isFinite(ssrBtnHeight) &&
      ssrBtnHeight <= target.compactControlMaxHeight;
  }
  if (cardRadiusOk && densityOk) {
    geometryScore += 3;
  } else {
    notes.push(`SSR card radius ${ssrCardRadius}px / density mismatch`);
  }

  // ---------------------------------------------------------------------------
  // Axis 5: Typography, Font Roles & Casing (10 pts)
  // ---------------------------------------------------------------------------
  let typographyScore = 0;
  const ssrHeadingFont = headingTag?.styles.get("font-family");
  const ssrButtonFont = buttonSurfaceTag?.styles.get("font-family");
  const ssrBadgeFont = badgeTag?.styles.get("font-family");

  if (matchesFontRole(ssrHeadingFont, target.headingFontRole, target.primarySansFont)) {
    typographyScore += 3;
  } else {
    notes.push(`SSR heading font "${ssrHeadingFont ?? ""}" != ${target.headingFontRole}`);
  }

  if (
    matchesFontRole(ssrButtonFont, target.uiFontRole, target.primarySansFont) &&
    matchesFontRole(ssrBadgeFont, target.uiFontRole, target.primarySansFont)
  ) {
    typographyScore += 3;
  } else {
    notes.push(`SSR UI font "${ssrButtonFont ?? ""}" != ${target.uiFontRole}`);
  }

  const ssrHeadingLs = parseCssEm(headingTag?.styles.get("letter-spacing"));
  if (target.headingLetterSpacing !== undefined) {
    if (
      Number.isFinite(ssrHeadingLs) &&
      Math.abs(ssrHeadingLs - target.headingLetterSpacing) <= 0.002
    ) {
      typographyScore += 2;
    } else {
      notes.push(`SSR heading tracking ${ssrHeadingLs}em != ${target.headingLetterSpacing}em`);
    }
  } else if (Number.isFinite(ssrHeadingLs)) {
    typographyScore += 2;
  } else {
    notes.push("SSR heading letter-spacing missing");
  }

  const ssrHeadingTransform = headingTag?.styles.get("text-transform") ?? "none";
  const ssrButtonTransform = buttonSurfaceTag?.styles.get("text-transform") ?? "none";
  const ssrBadgeTransform = badgeTag?.styles.get("text-transform") ?? "none";
  if (
    ssrHeadingTransform === target.headingTransform &&
    ssrButtonTransform === target.buttonTransform &&
    ssrBadgeTransform === target.uiTransform
  ) {
    typographyScore += 2;
  } else {
    notes.push(
      `SSR transforms H=${ssrHeadingTransform} B=${ssrButtonTransform} Badge=${ssrBadgeTransform}`,
    );
  }

  // ---------------------------------------------------------------------------
  // Axis 6: Component Defaults & Idioms (10 pts)
  // ---------------------------------------------------------------------------
  let defaultsScore = 0;
  const ssrCardEmphasis = cardTag?.attrs.get("data-vx-emphasis");
  if (ssrCardEmphasis === target.cardEmphasis) {
    defaultsScore += 2;
  } else {
    notes.push(`SSR Card emphasis ${ssrCardEmphasis ?? "none"} != ${target.cardEmphasis}`);
  }

  const ssrBtnEmphasis = buttonSurfaceTag?.attrs.get("data-vx-emphasis");
  const ssrBtnWeight = Number(buttonSurfaceTag?.styles.get("font-weight"));
  const expectedBtnWeight = resolved.typography.weights[target.buttonWeight];
  if (
    ssrBtnEmphasis === target.buttonEmphasis &&
    resolved.defaults.button.fontWeight === target.buttonWeight &&
    ssrBtnWeight === expectedBtnWeight
  ) {
    defaultsScore += 2;
  } else {
    notes.push(
      `SSR Button emphasis=${ssrBtnEmphasis ?? "none"} weight=${ssrBtnWeight} != ${target.buttonEmphasis}/${String(expectedBtnWeight)}`,
    );
  }

  const ssrBadgeEmphasis = badgeTag?.attrs.get("data-vx-emphasis");
  if (ssrBadgeEmphasis === target.badgeEmphasis) {
    defaultsScore += 2;
  } else {
    notes.push(`SSR Badge emphasis ${ssrBadgeEmphasis ?? "none"} != ${target.badgeEmphasis}`);
  }

  let tabsVariantOk = false;
  if (tabListTag !== undefined && activeTabTag !== undefined) {
    if (target.tabsVariant === "segmented") {
      const wrapper = findPrecedingSurfaceBefore(
        tags,
        tabListTag,
        (tag) =>
          tag.attrs.get("data-vx-surface") === "recessed" &&
          tag.attrs.get("data-vx-emphasis") === "soft",
      );
      const activeBg = activeTabTag.styles.get("background-color") ?? "";
      tabsVariantOk = wrapper !== undefined && activeBg.length > 0 && activeBg !== "transparent";
    } else if (target.tabsVariant === "underline") {
      const listBorderBottom = parseCssPx(tabListTag.styles.get("border-bottom-width"));
      const tabBorderBottom = parseCssPx(activeTabTag.styles.get("border-bottom-width"));
      tabsVariantOk = listBorderBottom === 1 && tabBorderBottom === 2;
    } else if (target.tabsVariant === "pill") {
      const tabRadius = parseCssPx(activeTabTag.styles.get("border-radius"));
      const listBorderBottom = parseCssPx(tabListTag.styles.get("border-bottom-width"));
      const activeBg = activeTabTag.styles.get("background-color") ?? "";
      tabsVariantOk =
        tabRadius >= 999 &&
        listBorderBottom === 0 &&
        activeBg.length > 0 &&
        activeBg !== "transparent";
    } else {
      const wrapper = findPrecedingSurfaceBefore(
        tags,
        tabListTag,
        (tag) =>
          tag.attrs.get("data-vx-surface") === "floating" &&
          tag.attrs.get("data-vx-emphasis") === "glass",
      );
      tabsVariantOk = wrapper !== undefined;
    }
  }
  if (tabsVariantOk) {
    defaultsScore += 2;
  } else {
    notes.push(`SSR Tabs variant structure mismatch (${target.tabsVariant})`);
  }

  const ssrInputEmphasis = inputSurfaceTag?.attrs.get("data-vx-emphasis");
  if (
    ssrInputEmphasis === target.inputEmphasis &&
    matchesAvatarShape(ssrAvatarRadius, target.avatarShape)
  ) {
    defaultsScore += 2;
  } else {
    notes.push(`SSR input emphasis=${ssrInputEmphasis ?? "none"} / avatar default mismatch`);
  }

  // ---------------------------------------------------------------------------
  // Axis 7: Motion & Interaction Character (5 pts)
  // ---------------------------------------------------------------------------
  let motionScore = 0;
  const profileOk =
    resolved.motion.profile === target.motionProfile &&
    (target.motionProfile !== "instant" || resolved.motion.durationScale === 0);
  if (profileOk) {
    motionScore += 2;
  } else {
    notes.push(`motion profile ${resolved.motion.profile} != ${target.motionProfile}`);
  }

  let pressPhysicsOk = resolved.interaction.press.effect === target.pressEffect;
  if (pressPhysicsOk && target.pressEffect === "specular-shift") {
    const restAngle = extractSpecularAngleDeg(cardRecipe.specularGradient);
    const pressCardRecipe = SurfaceRecipeController.resolve(tokens, {
      tier: resolved.defaults.card.tier,
      emphasis: resolved.defaults.card.emphasis,
      tone: "neutral",
      state: "press",
      scheme: target.scheme,
    });
    const pressAngle = extractSpecularAngleDeg(pressCardRecipe.specularGradient);
    pressPhysicsOk =
      Number.isFinite(restAngle) &&
      Number.isFinite(pressAngle) &&
      (pressAngle - restAngle + 360) % 360 === 25;
  } else if (pressPhysicsOk && target.elevationModel === "bottom-lip") {
    pressPhysicsOk = btnPressRecipe.transformTranslateY > 0;
  } else if (pressPhysicsOk && target.pressEffect === "indent") {
    pressPhysicsOk =
      (btnPressRecipe.transformTranslateX > 0 && btnPressRecipe.transformTranslateY > 0) ||
      btnPressRecipe.boxShadow.includes("inset");
  }
  if (pressPhysicsOk) {
    motionScore += 2;
  } else {
    notes.push(`press physics mismatch (${resolved.interaction.press.effect})`);
  }

  if (
    resolved.interaction.focusRing.style === target.focusRingStyle &&
    btnFocusRecipe.focusRingShadow !== null
  ) {
    motionScore += 1;
  } else {
    notes.push(`focusRing mismatch (${resolved.interaction.focusRing.style})`);
  }

  const total =
    paletteScore +
    surfacesScore +
    materialScore +
    geometryScore +
    typographyScore +
    defaultsScore +
    motionScore;

  return {
    id: entry.id,
    name: entry.name,
    scores: {
      palette: paletteScore,
      surfaces: surfacesScore,
      material: materialScore,
      geometry: geometryScore,
      typography: typographyScore,
      defaults: defaultsScore,
      motion: motionScore,
      total,
    },
    brandActual: btnRecipe.backgroundColor,
    brandDistance,
    canvasActual: schemeTokens.canvas,
    cardBgActual: cardRecipe.backgroundColor,
    cardBorderActual: `${String(cardRecipe.borderWidth)}px ${cardRecipe.borderStyle} ${cardRecipe.borderColor}`,
    cardShadowActual: cardRecipe.boxShadow,
    notes,
  };
}

await describe("16-Brand Pure VolouxConfig Fidelity Benchmark", async () => {
  await it("validates all 16 brand VolouxConfig JSON definitions cleanly", () => {
    assert.equal(BRAND_BENCHMARKS.length, 16);
    for (const brand of BRAND_BENCHMARKS) {
      const validation = ConfigController.validate(brand.config);
      assert.equal(
        validation.ok,
        true,
        `${brand.name} config failed validation: ${JSON.stringify(validation.issues)}`,
      );
    }
  });

  await it("renders full mini-app cleanly via SSR for all 16 brands without component prop overrides", () => {
    for (const brand of BRAND_BENCHMARKS) {
      const html = renderBrandMiniAppSsr(brand);
      assert.ok(html.length > 0, `${brand.name} rendered empty HTML`);
      assert.ok(html.includes(`data-vx-preset="${brand.config.preset}"`));
      assert.ok(html.includes('data-testid="bench-card"'));
      assert.ok(html.includes('data-testid="bench-heading"'));
      assert.ok(html.includes('data-testid="bench-button"'));
      assert.ok(html.includes('data-testid="bench-badge"'));
      assert.ok(html.includes('data-testid="bench-tabs-tablist"'));
      assert.ok(html.includes('data-testid="bench-input"'));
      assert.ok(html.includes('data-testid="bench-avatar-disc"'));
    }
  });

  await it("achieves >= 90/100 deterministic 7-axis fidelity score for every single one of the 16 brands", (t) => {
    const evaluations = BRAND_BENCHMARKS.map((brand) => scoreBrandBenchmark(brand));

    for (const result of evaluations) {
      const s = result.scores;
      const noteSuffix = result.notes.length > 0 ? ` | notes=${result.notes.join("; ")}` : "";
      t.diagnostic(
        `${result.name}: total=${String(s.total)}/100 [P=${String(s.palette)}/20 S=${String(s.surfaces)}/20 M=${String(s.material)}/20 G=${String(s.geometry)}/15 T=${String(s.typography)}/10 D=${String(s.defaults)}/10 Mo=${String(s.motion)}/5] | brand=${result.brandActual} (d=${result.brandDistance.toFixed(4)}) | canvas=${result.canvasActual} | cardBg=${result.cardBgActual} | cardBorder=${result.cardBorderActual} | cardShadow=${result.cardShadowActual}${noteSuffix}`,
      );
      assert.ok(
        result.scores.total >= 90,
        `${result.name} scored ${String(result.scores.total)}/100 (< 90). Breakdown: ${JSON.stringify(result.scores)}. Notes: ${result.notes.join("; ")}`,
      );
    }

    const averageScore =
      evaluations.reduce((sum, item) => sum + item.scores.total, 0) / evaluations.length;
    t.diagnostic(`16-Brand Mean Fidelity Score: ${averageScore.toFixed(2)}/100`);
    assert.ok(
      averageScore >= 95,
      `Expected 16-brand average >= 95, got ${averageScore.toFixed(1)}`,
    );
  });
});
