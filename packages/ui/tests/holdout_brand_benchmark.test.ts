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
  StatCard,
  Tabs,
  TextField,
  VolouxProvider,
} from "../dist/index.js";
import { SurfaceRecipeController } from "../dist/surface/index.web.js";
import {
  ColorSpaceController,
  ContrastAuditController,
  ContrastGuardModel,
  TokenCompilerController,
} from "../dist/tokens/index.js";

import type { ResolvedVolouxConfig, VolouxConfig } from "../dist/config/index.js";
import type { SurfaceRecipe } from "../dist/surface/index.web.js";

type ControlShape = "pill" | "rounded" | "sharp";
type AvatarShapeTarget = "circle" | "rounded" | "square";
type FontRole = "sans" | "display" | "serif" | "mono";
type CardRadiusToken = ResolvedVolouxConfig["defaults"]["card"]["radius"];
type ElevationModel = ResolvedVolouxConfig["surface"]["elevation"]["model"];
type MotionProfile = ResolvedVolouxConfig["motion"]["profile"];
type PressEffect = ResolvedVolouxConfig["interaction"]["press"]["effect"];
type FocusRingStyle = ResolvedVolouxConfig["interaction"]["focusRing"]["style"];
type FocusRingVisibility = ResolvedVolouxConfig["interaction"]["focusRing"]["visibility"];
type TabsVariant = ResolvedVolouxConfig["defaults"]["tabs"]["variant"];
type ButtonWeight = ResolvedVolouxConfig["defaults"]["button"]["fontWeight"];

interface HoldoutBrandTarget {
  readonly scheme: "light" | "dark";
  readonly brandHex: string;
  readonly expectDarkBrandInk?: boolean | undefined;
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
  readonly elevationIntensity?: number | undefined;
  readonly buttonShape: ControlShape;
  readonly inputShape: ControlShape;
  readonly badgeShape: ControlShape;
  readonly avatarShape: AvatarShapeTarget;
  readonly cardRadiusToken: CardRadiusToken;
  readonly cardRadiusRange: { readonly min: number; readonly max: number };
  readonly expectRadiiFull9999?: boolean | undefined;
  readonly headingFontRole: FontRole;
  readonly bodyFontRole?: FontRole | undefined;
  readonly uiFontRole: FontRole;
  readonly primarySansFont?: string | undefined;
  readonly headingLetterSpacing?: number | undefined;
  readonly lineHeightScale?: number | undefined;
  readonly tabularNumerals?: boolean | undefined;
  readonly headingTransform: "none" | "uppercase";
  readonly buttonTransform: "none" | "uppercase";
  readonly badgeTransform: "none" | "uppercase";
  readonly cardEmphasis: "soft" | "outline" | "glass";
  readonly buttonEmphasis: "solid" | "soft" | "outline" | "ghost" | "glass";
  readonly buttonWeight: ButtonWeight;
  readonly badgeEmphasis: "solid" | "soft" | "outline";
  readonly inputEmphasis: "solid" | "soft" | "outline" | "ghost" | "glass";
  readonly tabsVariant: TabsVariant;
  readonly motionProfile: MotionProfile;
  readonly pressEffect: PressEffect;
  readonly focusRingStyle: FocusRingStyle;
  readonly focusRingVisibility?: FocusRingVisibility | undefined;
  readonly focusRingWidth?: number | undefined;
}

interface HoldoutBrandEntry {
  readonly id: string;
  readonly name: string;
  readonly config: VolouxConfig;
  readonly target: HoldoutBrandTarget;
}

interface HoldoutAxisScores {
  readonly palette: number;
  readonly surfaces: number;
  readonly material: number;
  readonly geometry: number;
  readonly typography: number;
  readonly defaults: number;
  readonly motion: number;
  readonly total: number;
}

interface HoldoutEvaluation {
  readonly id: string;
  readonly name: string;
  readonly scores: HoldoutAxisScores;
  readonly brandActual: string;
  readonly brandDistance: number;
  readonly activeContrastFailures: number;
  readonly canvasActual: string;
  readonly cardBgActual: string;
  readonly cardBorderActual: string;
  readonly cardShadowActual: string;
  readonly notes: readonly string[];
}

const OPAQUE_HEX_PATTERN = /^#[0-9a-f]{6}$/i;

const HOLDOUT_BRAND_BENCHMARKS: readonly HoldoutBrandEntry[] = [
  {
    id: "anthropic-claude",
    name: "Anthropic / Claude",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "soft",
      palette: { brand: "#D97757", neutral: "#73726C" },
      typography: { fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] }, baseSize: 15 },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FAF9F5" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#F3F1EA" },
        foreground: { light: "#141413" },
        border: { light: "#E5E2D9" },
      },
      surface: { border: { width: 1, style: "solid", opacity: 1, colorMode: "subtle" } },
      typographyScale: {
        fontFamily: { serif: ["Newsreader", "Georgia", "serif"] },
        roles: { body: "sans", heading: "serif", ui: "sans" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "medium" },
        input: { emphasis: "outline", shape: "rounded" },
        card: { emphasis: "outline", radius: "lg" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "segmented" },
        avatar: { shape: "circle" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#D97757",
      foregroundHex: "#141413",
      canvasHex: "#FAF9F5",
      surfaceHex: "#FFFFFF",
      recessedHex: "#F3F1EA",
      borderWidth: 1,
      borderHex: "#E5E2D9",
      elevationModel: "ambient-glow",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "lg",
      cardRadiusRange: { min: 10, max: 24 },
      headingFontRole: "serif",
      bodyFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Inter",
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "medium",
      badgeEmphasis: "soft",
      inputEmphasis: "outline",
      tabsVariant: "segmented",
      motionProfile: "calm",
      pressEffect: "tint",
      focusRingStyle: "glow",
    },
  },
  {
    id: "slack",
    name: "Slack",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#4A154B", neutral: "#616061" },
      typography: {
        fontFamily: { sans: ["Lato", "Inter", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#F8F8F8" },
        foreground: { light: "#1D1C1D" },
        border: { light: "#DDDDDD" },
        semantic: { success: "#007A5A" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "bold" },
        input: { emphasis: "outline", shape: "rounded" },
        card: { emphasis: "outline", radius: "md" },
        badge: { emphasis: "soft", shape: "rounded" },
        tabs: { variant: "underline" },
        avatar: { shape: "rounded" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#4A154B",
      foregroundHex: "#1D1C1D",
      canvasHex: "#FFFFFF",
      surfaceHex: "#FFFFFF",
      recessedHex: "#F8F8F8",
      borderWidth: 1,
      borderHex: "#DDDDDD",
      elevationModel: "none",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "rounded",
      avatarShape: "rounded",
      cardRadiusToken: "md",
      cardRadiusRange: { min: 4, max: 10 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Lato",
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "bold",
      badgeEmphasis: "soft",
      inputEmphasis: "outline",
      tabsVariant: "underline",
      motionProfile: "snappy",
      pressEffect: "tint",
      focusRingStyle: "solid",
    },
  },
  {
    id: "netflix",
    name: "Netflix",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#E50914", neutral: "#808080" },
      typography: {
        fontFamily: { sans: ["Netflix Sans", "Inter", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 6 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#141414" },
        surface: { dark: "#1F1F1F" },
        surfaceRecessed: { dark: "#000000" },
        foreground: { dark: "#FFFFFF" },
      },
      surface: { border: { width: 0 }, elevation: { model: "none", intensity: 0 } },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "bold" },
        input: { emphasis: "soft", shape: "rounded" },
        card: { emphasis: "soft", radius: "sm" },
        badge: { emphasis: "solid", shape: "rounded" },
        tabs: { variant: "underline" },
        avatar: { shape: "rounded" },
      },
    },
    target: {
      scheme: "dark",
      brandHex: "#E50914",
      foregroundHex: "#FFFFFF",
      canvasHex: "#141414",
      surfaceHex: "#1F1F1F",
      recessedHex: "#000000",
      borderWidth: 0,
      elevationModel: "none",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "rounded",
      avatarShape: "rounded",
      cardRadiusToken: "sm",
      cardRadiusRange: { min: 2, max: 6 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Netflix Sans",
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
      cardEmphasis: "soft",
      buttonEmphasis: "solid",
      buttonWeight: "bold",
      badgeEmphasis: "solid",
      inputEmphasis: "soft",
      tabsVariant: "underline",
      motionProfile: "snappy",
      pressEffect: "tint",
      focusRingStyle: "solid",
    },
  },
  {
    id: "shopify-polaris",
    name: "Shopify (Polaris)",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "elevated",
      palette: { brand: "#303030", neutral: "#616161" },
      typography: {
        fontFamily: { sans: ["Inter", "-apple-system", "system-ui", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#F1F1F1" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#F7F7F7" },
        border: { light: "#E3E3E3" },
        semantic: { success: "#008060" },
      },
      surface: { elevation: { model: "layered-shadow", intensity: 0.45 } },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "semibold" },
        input: { emphasis: "outline", shape: "rounded" },
        card: { emphasis: "outline", radius: "lg" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "segmented" },
        avatar: { shape: "rounded" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#303030",
      canvasHex: "#F1F1F1",
      surfaceHex: "#FFFFFF",
      recessedHex: "#F7F7F7",
      borderWidth: 1,
      borderHex: "#E3E3E3",
      elevationModel: "layered-shadow",
      elevationIntensity: 0.45,
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "pill",
      avatarShape: "rounded",
      cardRadiusToken: "lg",
      cardRadiusRange: { min: 10, max: 16 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Inter",
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "semibold",
      badgeEmphasis: "soft",
      inputEmphasis: "outline",
      tabsVariant: "segmented",
      motionProfile: "fluid",
      pressEffect: "tint",
      focusRingStyle: "solid",
    },
  },
  {
    id: "twitch",
    name: "Twitch",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#9146FF", neutral: "#ADADB8" },
      typography: {
        fontFamily: { sans: ["Roobert", "Inter", "system-ui", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 6 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#0E0E10" },
        surface: { dark: "#18181B" },
        surfaceRecessed: { dark: "#1F1F23" },
        foreground: { dark: "#EFEFF1" },
        border: { dark: "#2D2D35" },
        semantic: { danger: "#EB0400" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "bold", textTransform: "none" },
        input: { emphasis: "soft", shape: "rounded" },
        card: { emphasis: "outline", radius: "md" },
        badge: { emphasis: "solid", shape: "rounded", textTransform: "uppercase" },
        tabs: { variant: "underline" },
        avatar: { shape: "circle" },
      },
    },
    target: {
      scheme: "dark",
      brandHex: "#9146FF",
      foregroundHex: "#EFEFF1",
      canvasHex: "#0E0E10",
      surfaceHex: "#18181B",
      recessedHex: "#1F1F23",
      borderWidth: 1,
      borderHex: "#2D2D35",
      elevationModel: "none",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "rounded",
      avatarShape: "circle",
      cardRadiusToken: "md",
      cardRadiusRange: { min: 4, max: 8 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Roobert",
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "uppercase",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "bold",
      badgeEmphasis: "solid",
      inputEmphasis: "soft",
      tabsVariant: "underline",
      motionProfile: "snappy",
      pressEffect: "tint",
      focusRingStyle: "solid",
    },
  },
  {
    id: "robinhood",
    name: "Robinhood",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#00C805", neutral: "#6A7278" },
      typography: {
        fontFamily: { sans: ["Capsule Sans", "Inter", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#F5F8FA" },
        foreground: { light: "#000000" },
        border: { light: "#E5E9EC" },
      },
      typographyScale: { tabularNumerals: true, headingLetterSpacing: -0.025 },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "bold" },
        input: { emphasis: "outline", shape: "rounded" },
        card: { emphasis: "outline", radius: "md" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "underline" },
        avatar: { shape: "circle" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#00C805",
      expectDarkBrandInk: true,
      foregroundHex: "#000000",
      canvasHex: "#FFFFFF",
      surfaceHex: "#FFFFFF",
      recessedHex: "#F5F8FA",
      borderWidth: 1,
      borderHex: "#E5E9EC",
      elevationModel: "none",
      buttonShape: "pill",
      inputShape: "rounded",
      badgeShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "md",
      cardRadiusRange: { min: 4, max: 10 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Capsule Sans",
      headingLetterSpacing: -0.025,
      tabularNumerals: true,
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "bold",
      badgeEmphasis: "soft",
      inputEmphasis: "outline",
      tabsVariant: "underline",
      motionProfile: "snappy",
      pressEffect: "tint",
      focusRingStyle: "solid",
    },
  },
  {
    id: "reddit",
    name: "Reddit",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#FF4500", neutral: "#576F76" },
      typography: {
        fontFamily: { sans: ["IBM Plex Sans", "Inter", "system-ui", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 10 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#EAEDEF" },
        foreground: { light: "#0F1A1C" },
        border: { light: "#E5EBEE" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "semibold" },
        input: { emphasis: "soft", shape: "pill" },
        card: { emphasis: "outline", radius: "xl" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "pill" },
        avatar: { shape: "circle" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#FF4500",
      foregroundHex: "#0F1A1C",
      canvasHex: "#FFFFFF",
      surfaceHex: "#FFFFFF",
      recessedHex: "#EAEDEF",
      borderWidth: 1,
      borderHex: "#E5EBEE",
      elevationModel: "none",
      buttonShape: "pill",
      inputShape: "pill",
      badgeShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "xl",
      cardRadiusRange: { min: 12, max: 20 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "IBM Plex Sans",
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "semibold",
      badgeEmphasis: "soft",
      inputEmphasis: "soft",
      tabsVariant: "pill",
      motionProfile: "snappy",
      pressEffect: "tint",
      focusRingStyle: "solid",
    },
  },
  {
    id: "arc-browser",
    name: "Arc Browser",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "frosted-acrylic",
      palette: { brand: "#6D5DF6", neutral: "#6E6A85" },
      typography: {
        fontFamily: { sans: ["Inter", "-apple-system", "system-ui", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 10 },
      color: {
        scheme: "light",
        contrast: "standard",
        preserveBrandSeed: true,
        canvas: { light: "#EEEAF8" },
        surface: { light: "#F7F4FF" },
      },
      surface: { translucency: { opacity: 0.72, blur: 24, saturation: 1.6, tintStrength: 0.28 } },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "semibold" },
        input: { emphasis: "glass", shape: "rounded" },
        card: { emphasis: "glass", radius: "lg" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "pill" },
        avatar: { shape: "circle" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#6D5DF6",
      canvasHex: "#EEEAF8",
      glassOpacity: 0.72,
      glassBlur: 24,
      glassSaturation: 1.6,
      borderWidth: 1,
      borderIsGlass: true,
      elevationModel: "layered-shadow",
      buttonShape: "pill",
      inputShape: "rounded",
      badgeShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "lg",
      cardRadiusRange: { min: 12, max: 22 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Inter",
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
      cardEmphasis: "glass",
      buttonEmphasis: "solid",
      buttonWeight: "semibold",
      badgeEmphasis: "soft",
      inputEmphasis: "glass",
      tabsVariant: "pill",
      motionProfile: "calm",
      pressEffect: "tint",
      focusRingStyle: "solid",
    },
  },
  {
    id: "aesop",
    name: "Aesop",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "editorial",
      palette: { brand: "#333333", neutral: "#666660" },
      typography: {
        fontFamily: { sans: ["Suisse Intl", "Inter", "Helvetica Neue", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 0 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFEF2" },
        surface: { light: "#FFFEF2" },
        surfaceRecessed: { light: "#F6F5E8" },
        foreground: { light: "#333333" },
        border: { light: "#D6D5C8" },
      },
      typographyScale: { roles: { body: "sans", heading: "serif", ui: "sans" } },
      defaults: {
        button: { emphasis: "solid", shape: "sharp", fontWeight: "medium" },
        input: { emphasis: "outline", shape: "sharp" },
        card: { emphasis: "outline", radius: "none" },
        badge: { emphasis: "outline", shape: "sharp" },
        tabs: { variant: "underline" },
        avatar: { shape: "square" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#333333",
      foregroundHex: "#333333",
      canvasHex: "#FFFEF2",
      surfaceHex: "#FFFEF2",
      recessedHex: "#F6F5E8",
      borderWidth: 1,
      borderHex: "#D6D5C8",
      elevationModel: "none",
      buttonShape: "sharp",
      inputShape: "sharp",
      badgeShape: "sharp",
      avatarShape: "square",
      cardRadiusToken: "none",
      cardRadiusRange: { min: 0, max: 0 },
      expectRadiiFull9999: true,
      headingFontRole: "serif",
      bodyFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Suisse Intl",
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "medium",
      badgeEmphasis: "outline",
      inputEmphasis: "outline",
      tabsVariant: "underline",
      motionProfile: "calm",
      pressEffect: "tint",
      focusRingStyle: "solid",
    },
  },
  {
    id: "nothing-os",
    name: "Nothing OS",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "outlined",
      palette: { brand: "#D71921", neutral: "#8E8E8E" },
      typography: { fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] }, baseSize: 14 },
      geometry: { spacingUnit: 4, radiusBase: 0 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#000000" },
        surface: { dark: "#141414" },
        surfaceRecessed: { dark: "#0B0B0B" },
        foreground: { dark: "#FFFFFF" },
        border: { dark: "#2A2A2A" },
      },
      typographyScale: {
        fontFamily: { mono: ["NType 82 Mono", "JetBrains Mono", "ui-monospace", "monospace"] },
        roles: { body: "sans", heading: "mono", ui: "mono" },
        headingTransform: "uppercase",
        uiTransform: "uppercase",
      },
      defaults: {
        button: {
          emphasis: "solid",
          shape: "pill",
          fontWeight: "semibold",
          textTransform: "uppercase",
        },
        input: { emphasis: "outline", shape: "sharp" },
        card: { emphasis: "outline", radius: "none" },
        badge: { emphasis: "outline", shape: "pill", textTransform: "uppercase" },
        tabs: { variant: "underline" },
        avatar: { shape: "circle" },
      },
    },
    target: {
      scheme: "dark",
      brandHex: "#D71921",
      foregroundHex: "#FFFFFF",
      canvasHex: "#000000",
      surfaceHex: "#141414",
      recessedHex: "#0B0B0B",
      borderWidth: 1,
      borderHex: "#2A2A2A",
      elevationModel: "none",
      buttonShape: "pill",
      inputShape: "sharp",
      badgeShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "none",
      cardRadiusRange: { min: 0, max: 0 },
      expectRadiiFull9999: true,
      headingFontRole: "mono",
      bodyFontRole: "sans",
      uiFontRole: "mono",
      headingTransform: "uppercase",
      buttonTransform: "uppercase",
      badgeTransform: "uppercase",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "semibold",
      badgeEmphasis: "outline",
      inputEmphasis: "outline",
      tabsVariant: "underline",
      motionProfile: "snappy",
      pressEffect: "tint",
      focusRingStyle: "double",
    },
  },
  {
    id: "windows-11-fluent",
    name: "Windows 11 (Fluent / Mica)",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "frosted-acrylic",
      palette: { brand: "#0067C0", neutral: "#6B6B6B" },
      typography: {
        fontFamily: { sans: ["Segoe UI Variable", "Segoe UI", "Inter", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 5 },
      color: {
        scheme: "light",
        contrast: "standard",
        preserveBrandSeed: true,
        canvas: { light: "#F3F3F3" },
        surface: { light: "#FFFFFF" },
        border: { light: "#E5E5E5" },
      },
      surface: { translucency: { opacity: 0.82, blur: 24, saturation: 1.25 } },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "semibold" },
        input: { emphasis: "glass", shape: "rounded" },
        card: { emphasis: "glass", radius: "lg" },
        badge: { emphasis: "soft", shape: "rounded" },
        tabs: { variant: "underline" },
        avatar: { shape: "circle" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#0067C0",
      canvasHex: "#F3F3F3",
      glassOpacity: 0.82,
      glassBlur: 24,
      glassSaturation: 1.25,
      borderWidth: 1,
      borderHex: "#E5E5E5",
      elevationModel: "layered-shadow",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "rounded",
      avatarShape: "circle",
      cardRadiusToken: "lg",
      cardRadiusRange: { min: 6, max: 12 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Segoe UI Variable",
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
      cardEmphasis: "glass",
      buttonEmphasis: "solid",
      buttonWeight: "semibold",
      badgeEmphasis: "soft",
      inputEmphasis: "glass",
      tabsVariant: "underline",
      motionProfile: "calm",
      pressEffect: "tint",
      focusRingStyle: "solid",
    },
  },
  {
    id: "nintendo-eshop",
    name: "Nintendo eShop",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "elevated",
      palette: { brand: "#E60012", neutral: "#767676" },
      typography: {
        fontFamily: { sans: ["Plus Jakarta Sans", "Inter", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 10 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#F2F2F2" },
        surface: { light: "#FFFFFF" },
        foreground: { light: "#2D2D2D" },
        border: { light: "#DCDCDC" },
        semantic: { info: "#00C3E3" },
      },
      motion: { profile: "playful" },
      interaction: { focusRing: { width: 3, offset: 2, style: "glow", visibility: "always" } },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "bold" },
        input: { emphasis: "soft", shape: "rounded" },
        card: { emphasis: "outline", radius: "lg" },
        badge: { emphasis: "solid", shape: "pill" },
        tabs: { variant: "pill" },
        avatar: { shape: "circle" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#E60012",
      foregroundHex: "#2D2D2D",
      canvasHex: "#F2F2F2",
      surfaceHex: "#FFFFFF",
      borderWidth: 1,
      borderHex: "#DCDCDC",
      elevationModel: "layered-shadow",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "lg",
      cardRadiusRange: { min: 10, max: 20 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Plus Jakarta Sans",
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "bold",
      badgeEmphasis: "solid",
      inputEmphasis: "soft",
      tabsVariant: "pill",
      motionProfile: "playful",
      pressEffect: "tint",
      focusRingStyle: "glow",
      focusRingVisibility: "always",
      focusRingWidth: 3,
    },
  },
  {
    id: "supabase",
    name: "Supabase",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "outlined",
      palette: { brand: "#3ECF8E", neutral: "#8F8F8F" },
      typography: { fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] }, baseSize: 14 },
      geometry: { spacingUnit: 4, radiusBase: 10 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#121212" },
        surface: { dark: "#1C1C1C" },
        surfaceRecessed: { dark: "#232323" },
        foreground: { dark: "#EDEDED" },
        border: { dark: "#2E2E2E" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "medium" },
        input: { emphasis: "outline", shape: "rounded" },
        card: { emphasis: "outline", radius: "md" },
        badge: { emphasis: "soft", shape: "rounded" },
        tabs: { variant: "underline" },
        avatar: { shape: "circle" },
      },
    },
    target: {
      scheme: "dark",
      brandHex: "#3ECF8E",
      expectDarkBrandInk: true,
      foregroundHex: "#EDEDED",
      canvasHex: "#121212",
      surfaceHex: "#1C1C1C",
      recessedHex: "#232323",
      borderWidth: 1,
      borderHex: "#2E2E2E",
      elevationModel: "none",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "rounded",
      avatarShape: "circle",
      cardRadiusToken: "md",
      cardRadiusRange: { min: 4, max: 10 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Inter",
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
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
    id: "medium",
    name: "Medium",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "editorial",
      palette: { brand: "#1A8917", neutral: "#6B6B6B" },
      typography: {
        fontFamily: { sans: ["Sohne", "Inter", "Helvetica Neue", "sans-serif"] },
        baseSize: 16,
      },
      geometry: { spacingUnit: 4, radiusBase: 16 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#FFFFFF" },
        foreground: { light: "#242424" },
        border: { light: "#F2F2F2" },
      },
      typographyScale: {
        roles: { body: "serif", heading: "serif", ui: "sans" },
        lineHeightScale: 1.6,
      },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "medium" },
        input: { emphasis: "outline", shape: "rounded" },
        card: { emphasis: "outline", radius: "xl" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "underline" },
        avatar: { shape: "circle" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#1A8917",
      foregroundHex: "#242424",
      canvasHex: "#FFFFFF",
      surfaceHex: "#FFFFFF",
      borderWidth: 1,
      borderHex: "#F2F2F2",
      elevationModel: "none",
      buttonShape: "pill",
      inputShape: "rounded",
      badgeShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "xl",
      cardRadiusRange: { min: 6, max: 12 },
      headingFontRole: "serif",
      bodyFontRole: "serif",
      uiFontRole: "sans",
      primarySansFont: "Sohne",
      lineHeightScale: 1.6,
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "medium",
      badgeEmphasis: "soft",
      inputEmphasis: "outline",
      tabsVariant: "underline",
      motionProfile: "calm",
      pressEffect: "tint",
      focusRingStyle: "solid",
    },
  },
  {
    id: "miro",
    name: "Miro",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "elevated",
      palette: { brand: "#4262FF", neutral: "#656B81" },
      typography: {
        fontFamily: { sans: ["Roobert", "Inter", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#F7F7F7" },
        surface: { light: "#FFFFFF" },
        foreground: { light: "#050038" },
        border: { light: "#E6E6E6" },
        semantic: { warning: "#FFD02F" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "semibold" },
        input: { emphasis: "outline", shape: "rounded" },
        card: { emphasis: "outline", radius: "lg" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "segmented" },
        avatar: { shape: "circle" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#4262FF",
      foregroundHex: "#050038",
      canvasHex: "#F7F7F7",
      surfaceHex: "#FFFFFF",
      borderWidth: 1,
      borderHex: "#E6E6E6",
      elevationModel: "layered-shadow",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "lg",
      cardRadiusRange: { min: 10, max: 16 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Roobert",
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "semibold",
      badgeEmphasis: "soft",
      inputEmphasis: "outline",
      tabsVariant: "segmented",
      motionProfile: "fluid",
      pressEffect: "tint",
      focusRingStyle: "solid",
    },
  },
  {
    id: "playstation-5",
    name: "PlayStation 5",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "frosted-acrylic",
      palette: { brand: "#0070D1", neutral: "#9BA3B4" },
      typography: {
        fontFamily: { sans: ["SST", "Inter", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 10 },
      color: {
        scheme: "dark",
        contrast: "standard",
        preserveBrandSeed: true,
        canvas: { dark: "#0B0E17" },
        surface: { dark: "#141A29" },
        foreground: { dark: "#F5F7FA" },
      },
      surface: { translucency: { opacity: 0.68, blur: 24, saturation: 1.4, tintStrength: 0.14 } },
      motion: { profile: "fluid" },
      interaction: { focusRing: { width: 2, offset: 2, style: "glow", visibility: "always" } },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "semibold" },
        input: { emphasis: "glass", shape: "pill" },
        card: { emphasis: "glass", radius: "xl" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "pill" },
        avatar: { shape: "circle" },
      },
    },
    target: {
      scheme: "dark",
      brandHex: "#0070D1",
      foregroundHex: "#F5F7FA",
      canvasHex: "#0B0E17",
      glassOpacity: 0.68,
      glassBlur: 24,
      glassSaturation: 1.4,
      borderWidth: 1,
      borderIsGlass: true,
      elevationModel: "layered-shadow",
      buttonShape: "pill",
      inputShape: "pill",
      badgeShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "xl",
      cardRadiusRange: { min: 16, max: 28 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "SST",
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
      cardEmphasis: "glass",
      buttonEmphasis: "solid",
      buttonWeight: "semibold",
      badgeEmphasis: "soft",
      inputEmphasis: "glass",
      tabsVariant: "pill",
      motionProfile: "fluid",
      pressEffect: "tint",
      focusRingStyle: "glow",
      focusRingVisibility: "always",
    },
  },
  {
    id: "cash-app",
    name: "Cash App",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#00D632", neutral: "#666666" },
      typography: {
        fontFamily: { sans: ["Cash Market", "Inter", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 12 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#F5F5F5" },
        foreground: { light: "#000000" },
      },
      surface: { border: { width: 0 }, elevation: { model: "none", intensity: 0 } },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "bold" },
        input: { emphasis: "soft", shape: "pill" },
        card: { emphasis: "soft", radius: "xl" },
        badge: { emphasis: "solid", shape: "pill" },
        tabs: { variant: "pill" },
        avatar: { shape: "circle" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#00D632",
      expectDarkBrandInk: true,
      foregroundHex: "#000000",
      canvasHex: "#FFFFFF",
      surfaceHex: "#F5F5F5",
      borderWidth: 0,
      elevationModel: "none",
      buttonShape: "pill",
      inputShape: "pill",
      badgeShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "xl",
      cardRadiusRange: { min: 14, max: 24 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Cash Market",
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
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
    id: "substack",
    name: "Substack",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#FF6719", neutral: "#777777" },
      typography: { fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] }, baseSize: 15 },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#F7F7F7" },
        foreground: { light: "#181818" },
        border: { light: "#E6E6E6" },
      },
      typographyScale: {
        fontFamily: { serif: ["Spectral", "Newsreader", "Georgia", "serif"] },
        roles: { body: "sans", heading: "serif", ui: "sans" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "semibold" },
        input: { emphasis: "outline", shape: "rounded" },
        card: { emphasis: "outline", radius: "md" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "underline" },
        avatar: { shape: "circle" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#FF6719",
      foregroundHex: "#181818",
      canvasHex: "#FFFFFF",
      surfaceHex: "#FFFFFF",
      recessedHex: "#F7F7F7",
      borderWidth: 1,
      borderHex: "#E6E6E6",
      elevationModel: "none",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "md",
      cardRadiusRange: { min: 4, max: 10 },
      headingFontRole: "serif",
      bodyFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Inter",
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "semibold",
      badgeEmphasis: "soft",
      inputEmphasis: "outline",
      tabsVariant: "underline",
      motionProfile: "snappy",
      pressEffect: "tint",
      focusRingStyle: "solid",
    },
  },
  {
    id: "atlassian-jira",
    name: "Atlassian (Jira)",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "outlined",
      palette: { brand: "#0C66E4", neutral: "#626F86" },
      typography: {
        fontFamily: { sans: ["Atlassian Sans", "Inter", "system-ui", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 6 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#F7F8F9" },
        foreground: { light: "#172B4D" },
        border: { light: "#DCDFE4" },
      },
      defaults: {
        button: {
          emphasis: "solid",
          shape: "rounded",
          fontWeight: "medium",
          textTransform: "none",
        },
        input: { emphasis: "outline", shape: "rounded" },
        card: { emphasis: "outline", radius: "md" },
        badge: { emphasis: "soft", shape: "rounded", textTransform: "uppercase" },
        tabs: { variant: "underline" },
        avatar: { shape: "circle" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#0C66E4",
      foregroundHex: "#172B4D",
      canvasHex: "#FFFFFF",
      surfaceHex: "#FFFFFF",
      recessedHex: "#F7F8F9",
      borderWidth: 1,
      borderHex: "#DCDFE4",
      elevationModel: "none",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "rounded",
      avatarShape: "circle",
      cardRadiusToken: "md",
      cardRadiusRange: { min: 2, max: 6 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Atlassian Sans",
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "uppercase",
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
    id: "material-you-m3",
    name: "Material You (M3)",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "soft",
      palette: { brand: "#6750A4", neutral: "#79747E" },
      typography: {
        fontFamily: { sans: ["Roboto", "Inter", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FEF7FF" },
        surface: { light: "#F3EDF7" },
        surfaceRecessed: { light: "#ECE6F0" },
        foreground: { light: "#1D1B20" },
      },
      surface: { border: { width: 0 }, elevation: { model: "ambient-glow", intensity: 0.35 } },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "medium" },
        input: { emphasis: "soft", shape: "pill" },
        card: { emphasis: "soft", radius: "xl" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "pill" },
        avatar: { shape: "circle" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#6750A4",
      foregroundHex: "#1D1B20",
      canvasHex: "#FEF7FF",
      surfaceHex: "#F3EDF7",
      recessedHex: "#ECE6F0",
      borderWidth: 0,
      elevationModel: "ambient-glow",
      elevationIntensity: 0.35,
      buttonShape: "pill",
      inputShape: "pill",
      badgeShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "xl",
      cardRadiusRange: { min: 16, max: 32 },
      headingFontRole: "display",
      uiFontRole: "sans",
      primarySansFont: "Roboto",
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
      cardEmphasis: "soft",
      buttonEmphasis: "solid",
      buttonWeight: "medium",
      badgeEmphasis: "soft",
      inputEmphasis: "soft",
      tabsVariant: "pill",
      motionProfile: "calm",
      pressEffect: "tint",
      focusRingStyle: "glow",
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
        normalized.includes("iowan") ||
        normalized.includes("spectral"))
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

function isTagBorderless(tag: ParsedTag | undefined): boolean {
  if (tag === undefined) {
    return false;
  }
  const bw = tag.styles.get("border-width");
  const bs = tag.styles.get("border-style");
  const bc = tag.styles.get("border-color");
  const widthZeroOrUnset = bw === undefined || parseCssPx(bw) === 0;
  const styleNoneOrUnset = bs === undefined || bs === "none";
  const colorTransparentOrUnset = bc === undefined || bc === "transparent";
  return widthZeroOrUnset && styleNoneOrUnset && colorTransparentOrUnset;
}

function renderHoldoutMiniAppSsr(entry: HoldoutBrandEntry): string {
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
        createElement(StatCard, {
          label: "Active Metric",
          value: "$12,480",
          delta: "+14.2%",
          deltaTone: "success",
          testId: "bench-stat-card",
        }),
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

function scoreHoldoutBrand(entry: HoldoutBrandEntry): HoldoutEvaluation {
  const { target } = entry;
  const resolved = ConfigController.resolve(entry.config);
  const tokens = TokenCompilerController.compile(resolved);
  const schemeTokens = target.scheme === "dark" ? tokens.dark : tokens.light;
  const guard = new ContrastGuardModel(resolved.color.contrast);
  const notes: string[] = [];

  const contrastAudit = ContrastAuditController.audit(tokens);
  const activeSchemeFailures = contrastAudit.filter(
    (item) => item.scheme === target.scheme && !item.passed,
  );

  const btnRecipe: SurfaceRecipe = SurfaceRecipeController.resolve(tokens, {
    tier: "raised",
    emphasis: resolved.defaults.button.emphasis,
    tone: "brand",
    state: "rest",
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
    emphasis: "soft",
    tone: "neutral",
    state: "rest",
    scheme: target.scheme,
  });

  const html = renderHoldoutMiniAppSsr(entry);
  const tags = parseOpenTags(html);

  const cardTag = findTagByTestId(tags, "bench-card");
  const statCardHostTag = findTagByTestId(tags, "bench-stat-card");
  const statCardSurfaceTag =
    statCardHostTag !== undefined ? findNextSurfaceAfter(tags, statCardHostTag) : undefined;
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
  // Axis 1: Palette, Brand Fidelity & Active-Scheme Contrast Audit (20 pts)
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

  let fgAndInkOk = true;
  if (target.foregroundHex !== undefined) {
    const fgDist = oklchDistance(schemeTokens.foreground, target.foregroundHex);
    if (fgDist > 0.02) {
      fgAndInkOk = false;
      notes.push(`fg dist ${fgDist.toFixed(4)} (>0.02)`);
    }
  } else {
    const fgCanvasWcag = guard.computeWcagRatio(schemeTokens.foreground, schemeTokens.canvas);
    if (fgCanvasWcag < 7) {
      fgAndInkOk = false;
      notes.push(`fg/canvas contrast ${fgCanvasWcag.toFixed(2)} (<7)`);
    }
  }
  if (target.expectDarkBrandInk === true) {
    const inkL = ColorSpaceController.parseToOklch(btnRecipe.foregroundColor).l;
    if (inkL >= 0.35) {
      fgAndInkOk = false;
      notes.push(
        `expected dark brand ink, got ${btnRecipe.foregroundColor} (L=${inkL.toFixed(2)})`,
      );
    }
  }
  if (fgAndInkOk) {
    paletteScore += 4;
  }

  if (
    activeSchemeFailures.length === 0 &&
    guard.passes(btnRecipe.foregroundColor, btnRecipe.backgroundColor, "text")
  ) {
    paletteScore += 4;
  } else {
    const failedPairs = activeSchemeFailures.map((f) => f.pair).join(",");
    notes.push(
      `active scheme contrast failures=${String(activeSchemeFailures.length)} [${failedPairs}]`,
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
    if (alphaDiff <= 0.02) {
      surfacesScore += 8;
    } else if (alphaDiff <= 0.06) {
      surfacesScore += 4;
      notes.push(`glass alpha diff ${alphaDiff.toFixed(3)}`);
    } else {
      notes.push(`glass alpha mismatch (${String(actualAlpha)} vs ${String(target.glassOpacity)})`);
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
  // Axis 3: Surface Material, Opaque Custom Borders, Borderless StatCard & Elevation (20 pts)
  // ---------------------------------------------------------------------------
  let materialScore = 0;
  const borderWidthMatch =
    target.borderWidth === 0
      ? cardRecipe.borderWidth === 0 &&
        cardRecipe.borderStyle === "none" &&
        isTagBorderless(cardTag)
      : cardRecipe.borderWidth === target.borderWidth &&
        parseCssPx(cardTag?.styles.get("border-width")) === target.borderWidth;
  if (borderWidthMatch) {
    materialScore += 6;
  } else {
    notes.push(
      `borderWidth mismatch (${String(cardRecipe.borderWidth)} vs ${String(target.borderWidth)})`,
    );
  }

  if (target.borderWidth === 0) {
    const statCardBorderless = isTagBorderless(statCardSurfaceTag);
    if (cardRecipe.borderColor === "transparent" && statCardBorderless) {
      materialScore += 6;
    } else {
      notes.push(
        `borderless check failed (cardBorder=${cardRecipe.borderColor}, statCardBorderless=${String(statCardBorderless)})`,
      );
    }
  } else if (target.borderIsGlass === true) {
    const borderAlpha = extractColorAlpha(cardRecipe.borderColor);
    if (borderAlpha > 0 && borderAlpha < 0.8) {
      materialScore += 6;
    } else {
      notes.push(`glass border alpha out of range (${String(borderAlpha)})`);
    }
  } else if (target.borderHex !== undefined) {
    const isExactOpaqueHex = OPAQUE_HEX_PATTERN.test(cardRecipe.borderColor);
    const borderDist = oklchDistance(cardRecipe.borderColor, target.borderHex);
    const ssrBorderColor = cardTag?.styles.get("border-color") ?? "";
    const ssrNotCrushedRgba =
      !ssrBorderColor.startsWith("rgba(") &&
      (OPAQUE_HEX_PATTERN.test(ssrBorderColor) || ssrBorderColor.startsWith("rgb("));
    if (isExactOpaqueHex && borderDist <= 0.02 && ssrNotCrushedRgba) {
      materialScore += 6;
    } else {
      notes.push(
        `opaque custom border failed (recipe=${cardRecipe.borderColor}, ssr=${ssrBorderColor}, dist=${borderDist.toFixed(4)})`,
      );
    }
  }

  if (resolved.surface.elevation.model === target.elevationModel) {
    materialScore += 3;
  } else {
    notes.push(`elevation model ${resolved.surface.elevation.model} vs ${target.elevationModel}`);
  }

  let elevationPhysicsOk = false;
  if (target.elevationModel === "layered-shadow") {
    const intensityOk =
      target.elevationIntensity === undefined ||
      Math.abs(resolved.surface.elevation.intensity - target.elevationIntensity) <= 0.01;
    if (target.glassBlur !== undefined) {
      elevationPhysicsOk =
        intensityOk &&
        cardRecipe.backdropBlur === target.glassBlur &&
        cardRecipe.backdropSaturation === target.glassSaturation &&
        cardRecipe.elevationShadowRadius > 0;
    } else {
      elevationPhysicsOk =
        intensityOk && cardRecipe.elevationShadowRadius > 0 && cardRecipe.boxShadow !== "none";
    }
  } else if (target.elevationModel === "ambient-glow") {
    const intensityOk =
      target.elevationIntensity === undefined ||
      Math.abs(resolved.surface.elevation.intensity - target.elevationIntensity) <= 0.01;
    elevationPhysicsOk =
      intensityOk && cardRecipe.elevationShadowRadius > 0 && cardRecipe.boxShadow !== "none";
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
  const expectedCardRadius = tokens.radii[target.cardRadiusToken];

  if (matchesControlShape(ssrBtnRadius, target.buttonShape)) {
    geometryScore += 3;
  } else {
    notes.push(`SSR button radius ${String(ssrBtnRadius)}px != ${target.buttonShape}`);
  }

  if (matchesControlShape(ssrInputRadius, target.inputShape)) {
    geometryScore += 3;
  } else {
    notes.push(`SSR input radius ${String(ssrInputRadius)}px != ${target.inputShape}`);
  }

  if (matchesControlShape(ssrBadgeRadius, target.badgeShape)) {
    geometryScore += 3;
  } else {
    notes.push(`SSR badge radius ${String(ssrBadgeRadius)}px != ${target.badgeShape}`);
  }

  if (matchesAvatarShape(ssrAvatarRadius, target.avatarShape)) {
    geometryScore += 3;
  } else {
    notes.push(`SSR avatar radius ${String(ssrAvatarRadius)}px != ${target.avatarShape}`);
  }

  const cardRadiusMatchesToken =
    resolved.defaults.card.radius === target.cardRadiusToken &&
    Number.isFinite(ssrCardRadius) &&
    ssrCardRadius === expectedCardRadius &&
    ssrCardRadius >= target.cardRadiusRange.min &&
    ssrCardRadius <= target.cardRadiusRange.max;
  const radiiFullOk = target.expectRadiiFull9999 !== true || tokens.radii.full === 9999;

  if (cardRadiusMatchesToken && radiiFullOk) {
    geometryScore += 3;
  } else {
    notes.push(
      `SSR card radius ${String(ssrCardRadius)}px (expected ${String(expectedCardRadius)}px / ${target.cardRadiusToken}, radii.full=${String(tokens.radii.full)})`,
    );
  }

  // ---------------------------------------------------------------------------
  // Axis 5: Typography, Font Roles & Independent Button/Badge Casing (10 pts)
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

  const bodyRoleOk =
    target.bodyFontRole === undefined || resolved.typography.roles.body === target.bodyFontRole;
  if (
    bodyRoleOk &&
    matchesFontRole(ssrButtonFont, target.uiFontRole, target.primarySansFont) &&
    matchesFontRole(ssrBadgeFont, target.uiFontRole, target.primarySansFont)
  ) {
    typographyScore += 2;
  } else {
    notes.push(
      `SSR UI/body font mismatch (btn="${ssrButtonFont ?? ""}", bodyRole=${resolved.typography.roles.body})`,
    );
  }

  const ssrHeadingLs = parseCssEm(headingTag?.styles.get("letter-spacing"));
  const trackingOk =
    target.headingLetterSpacing !== undefined
      ? Number.isFinite(ssrHeadingLs) &&
        Math.abs(ssrHeadingLs - target.headingLetterSpacing) <= 0.002
      : Number.isFinite(ssrHeadingLs);
  const lineHeightOk =
    target.lineHeightScale === undefined ||
    Math.abs(resolved.typography.lineHeightScale - target.lineHeightScale) <= 0.01;
  const tabularOk =
    target.tabularNumerals === undefined ||
    resolved.typography.tabularNumerals === target.tabularNumerals;
  if (trackingOk && lineHeightOk && tabularOk) {
    typographyScore += 2;
  } else {
    notes.push(
      `typography metrics mismatch (tracking=${String(ssrHeadingLs)}em, lh=${String(resolved.typography.lineHeightScale)})`,
    );
  }

  const ssrHeadingTransform = headingTag?.styles.get("text-transform") ?? "none";
  const ssrButtonTransform = buttonSurfaceTag?.styles.get("text-transform") ?? "none";
  const ssrBadgeTransform = badgeTag?.styles.get("text-transform") ?? "none";
  if (
    ssrHeadingTransform === target.headingTransform &&
    ssrButtonTransform === target.buttonTransform &&
    ssrBadgeTransform === target.badgeTransform
  ) {
    typographyScore += 3;
  } else {
    notes.push(
      `SSR transforms H=${ssrHeadingTransform} B=${ssrButtonTransform} Badge=${ssrBadgeTransform} (expected H=${target.headingTransform} B=${target.buttonTransform} Badge=${target.badgeTransform})`,
    );
  }

  // ---------------------------------------------------------------------------
  // Axis 6: Component Defaults (Card, StatCard, Button, Badge, Tabs, TextField, Avatar) (10 pts)
  // ---------------------------------------------------------------------------
  let defaultsScore = 0;
  const ssrCardEmphasis = cardTag?.attrs.get("data-vx-emphasis");
  const ssrStatCardEmphasis = statCardSurfaceTag?.attrs.get("data-vx-emphasis");
  const ssrStatCardRadius = parseCssPx(statCardSurfaceTag?.styles.get("border-radius"));
  if (
    ssrCardEmphasis === target.cardEmphasis &&
    ssrStatCardEmphasis === target.cardEmphasis &&
    ssrStatCardRadius === expectedCardRadius
  ) {
    defaultsScore += 2;
  } else {
    notes.push(
      `SSR Card/StatCard defaults mismatch (card=${ssrCardEmphasis ?? "none"}, statCard=${ssrStatCardEmphasis ?? "none"}, statRadius=${String(ssrStatCardRadius)}px)`,
    );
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
      `SSR Button emphasis=${ssrBtnEmphasis ?? "none"} weight=${String(ssrBtnWeight)} != ${target.buttonEmphasis}/${String(expectedBtnWeight)}`,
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
  // Axis 7: Motion, Focus Ring & Interaction Physics (5 pts)
  // ---------------------------------------------------------------------------
  let motionScore = 0;
  if (resolved.motion.profile === target.motionProfile) {
    motionScore += 2;
  } else {
    notes.push(`motion profile ${resolved.motion.profile} != ${target.motionProfile}`);
  }

  if (resolved.interaction.press.effect === target.pressEffect) {
    motionScore += 1;
  } else {
    notes.push(`press effect ${resolved.interaction.press.effect} != ${target.pressEffect}`);
  }

  const focusStyleOk = resolved.interaction.focusRing.style === target.focusRingStyle;
  const focusVisibilityOk =
    target.focusRingVisibility === undefined ||
    resolved.interaction.focusRing.visibility === target.focusRingVisibility;
  const focusWidthOk =
    target.focusRingWidth === undefined ||
    resolved.interaction.focusRing.width === target.focusRingWidth;
  if (
    focusStyleOk &&
    focusVisibilityOk &&
    focusWidthOk &&
    btnFocusRecipe.focusRingShadow !== null
  ) {
    motionScore += 2;
  } else {
    notes.push(
      `focusRing mismatch (style=${resolved.interaction.focusRing.style}, vis=${resolved.interaction.focusRing.visibility}, w=${String(resolved.interaction.focusRing.width)})`,
    );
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
    activeContrastFailures: activeSchemeFailures.length,
    canvasActual: schemeTokens.canvas,
    cardBgActual: cardRecipe.backgroundColor,
    cardBorderActual: `${String(cardRecipe.borderWidth)}px ${cardRecipe.borderStyle} ${cardRecipe.borderColor}`,
    cardShadowActual: cardRecipe.boxShadow,
    notes,
  };
}

await describe("20-Brand Unseen Holdout Pure VolouxConfig Benchmark", async () => {
  await it("validates all 20 holdout brand VolouxConfig JSON definitions cleanly", () => {
    assert.equal(HOLDOUT_BRAND_BENCHMARKS.length, 20);
    for (const brand of HOLDOUT_BRAND_BENCHMARKS) {
      const validation = ConfigController.validate(brand.config);
      assert.equal(
        validation.ok,
        true,
        `${brand.name} config failed validation: ${JSON.stringify(validation.issues)}`,
      );
    }
  });

  await it("renders full mini-app (Card, StatCard, Heading, Button, Badge, Tabs, TextField, Avatar) cleanly via SSR for all 20 holdout brands", () => {
    for (const brand of HOLDOUT_BRAND_BENCHMARKS) {
      const html = renderHoldoutMiniAppSsr(brand);
      assert.ok(html.length > 0, `${brand.name} rendered empty HTML`);
      assert.ok(html.includes(`data-vx-preset="${brand.config.preset}"`));
      assert.ok(html.includes('data-testid="bench-card"'));
      assert.ok(html.includes('data-testid="bench-stat-card"'));
      assert.ok(html.includes('data-testid="bench-heading"'));
      assert.ok(html.includes('data-testid="bench-button"'));
      assert.ok(html.includes('data-testid="bench-badge"'));
      assert.ok(html.includes('data-testid="bench-tabs-tablist"'));
      assert.ok(html.includes('data-testid="bench-input"'));
      assert.ok(html.includes('data-testid="bench-avatar-disc"'));
    }
  });

  await it("enforces key structural invariants: Nothing OS 0px+pill coexistence, Aesop radii.full===9999, Twitch/Atlassian independent badge casing, borderless StatCards, and opaque custom borders", () => {
    // Nothing OS: sharp 0px cards + 9999px pill buttons & circular avatars coexist
    const nothingEntry = HOLDOUT_BRAND_BENCHMARKS.find((b) => b.id === "nothing-os");
    assert.ok(nothingEntry !== undefined);
    const nothingTokens = TokenCompilerController.compile(
      ConfigController.resolve(nothingEntry.config),
    );
    assert.equal(nothingTokens.radii.none, 0);
    assert.equal(nothingTokens.radii.full, 9999);
    const nothingTags = parseOpenTags(renderHoldoutMiniAppSsr(nothingEntry));
    const nothingCard = findTagByTestId(nothingTags, "bench-card");
    const nothingBtnHost = findTagByTestId(nothingTags, "bench-button");
    const nothingBtnSurface =
      nothingBtnHost !== undefined ? findNextSurfaceAfter(nothingTags, nothingBtnHost) : undefined;
    const nothingAvatar = findTagByTestId(nothingTags, "bench-avatar-disc");
    assert.equal(parseCssPx(nothingCard?.styles.get("border-radius")), 0);
    assert.ok(parseCssPx(nothingBtnSurface?.styles.get("border-radius")) >= 999);
    assert.ok(parseCssPx(nothingAvatar?.styles.get("border-radius")) >= 999);

    // Aesop: radiusBase 0 still preserves tokens.radii.full === 9999
    const aesopEntry = HOLDOUT_BRAND_BENCHMARKS.find((b) => b.id === "aesop");
    assert.ok(aesopEntry !== undefined);
    const aesopTokens = TokenCompilerController.compile(
      ConfigController.resolve(aesopEntry.config),
    );
    assert.equal(aesopTokens.radii.full, 9999);

    // Twitch & Atlassian: Badge is uppercase while Button is NOT uppercase
    for (const id of ["twitch", "atlassian-jira"]) {
      const entry = HOLDOUT_BRAND_BENCHMARKS.find((b) => b.id === id);
      assert.ok(entry !== undefined);
      const tags = parseOpenTags(renderHoldoutMiniAppSsr(entry));
      const badge = findTagByTestId(tags, "bench-badge");
      const btnHost = findTagByTestId(tags, "bench-button");
      const btnSurface = btnHost !== undefined ? findNextSurfaceAfter(tags, btnHost) : undefined;
      assert.equal(
        badge?.styles.get("text-transform"),
        "uppercase",
        `${entry.name} Badge must be uppercase`,
      );
      assert.notEqual(
        btnSurface?.styles.get("text-transform"),
        "uppercase",
        `${entry.name} Button must NOT be uppercase`,
      );
    }

    // Borderless brands (Netflix, Cash App, Material You): StatCard ALSO renders borderless
    for (const id of ["netflix", "cash-app", "material-you-m3"]) {
      const entry = HOLDOUT_BRAND_BENCHMARKS.find((b) => b.id === id);
      assert.ok(entry !== undefined);
      const tags = parseOpenTags(renderHoldoutMiniAppSsr(entry));
      const statHost = findTagByTestId(tags, "bench-stat-card");
      const statSurface = statHost !== undefined ? findNextSurfaceAfter(tags, statHost) : undefined;
      assert.ok(isTagBorderless(statSurface), `${entry.name} StatCard must render borderless`);
    }
  });

  await it("achieves >= 90/100 deterministic 7-axis fidelity score and 0 active-scheme contrast failures for all 20 unseen holdout brands", (t) => {
    const evaluations = HOLDOUT_BRAND_BENCHMARKS.map((brand) => scoreHoldoutBrand(brand));

    for (const result of evaluations) {
      const s = result.scores;
      const noteSuffix = result.notes.length > 0 ? ` | notes=${result.notes.join("; ")}` : "";
      t.diagnostic(
        `${result.name}: total=${String(s.total)}/100 [P=${String(s.palette)}/20 S=${String(s.surfaces)}/20 M=${String(s.material)}/20 G=${String(s.geometry)}/15 T=${String(s.typography)}/10 D=${String(s.defaults)}/10 Mo=${String(s.motion)}/5] | brand=${result.brandActual} (d=${result.brandDistance.toFixed(4)}) | contrastFails=${String(result.activeContrastFailures)} | canvas=${result.canvasActual} | cardBg=${result.cardBgActual} | cardBorder=${result.cardBorderActual} | cardShadow=${result.cardShadowActual}${noteSuffix}`,
      );
      assert.equal(
        result.activeContrastFailures,
        0,
        `${result.name} had ${String(result.activeContrastFailures)} active-scheme contrast failures`,
      );
      assert.ok(
        result.scores.total >= 90,
        `${result.name} scored ${String(result.scores.total)}/100 (< 90). Breakdown: ${JSON.stringify(result.scores)}. Notes: ${result.notes.join("; ")}`,
      );
    }

    const averageScore =
      evaluations.reduce((sum, item) => sum + item.scores.total, 0) / evaluations.length;
    t.diagnostic(`20-Brand Holdout Mean Fidelity Score: ${averageScore.toFixed(2)}/100`);
    assert.ok(
      averageScore >= 95,
      `Expected 20-brand holdout mean >= 95, got ${averageScore.toFixed(2)}`,
    );
  });
});
