import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { ConfigController } from "../dist/config/index.js";
import {
  Avatar,
  Badge,
  Button,
  Card,
  Checkbox,
  Heading,
  StatCard,
  Switch,
  Tabs,
  Text,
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
type SwitchShapeTarget = "pill" | "rounded" | "sharp";
type AvatarShapeTarget = "circle" | "rounded" | "square";
type FontRole = "sans" | "display" | "serif" | "mono";
type CardRadiusToken = ResolvedVolouxConfig["defaults"]["card"]["radius"];
type ElevationModel = ResolvedVolouxConfig["surface"]["elevation"]["model"];
type SurfaceMaterial = ResolvedVolouxConfig["surface"]["material"];
type TabsVariant = ResolvedVolouxConfig["defaults"]["tabs"]["variant"];
type ButtonWeight = ResolvedVolouxConfig["defaults"]["button"]["fontWeight"];

interface Cycle2BrandTarget {
  readonly scheme: "light" | "dark";
  readonly brandHex: string;
  readonly expectDarkBrandInk?: boolean | undefined;
  readonly expectExactStep11: boolean;
  readonly foregroundHex: string;
  readonly foregroundMutedHex: string;
  readonly canvasHex: string;
  readonly surfaceHex: string;
  readonly recessedHex: string;
  readonly borderWidth: number;
  readonly borderHex?: string | undefined;
  readonly borderIsNeonEdge?: boolean | undefined;
  readonly inputBorderless: boolean;
  readonly surfaceMaterial: SurfaceMaterial;
  readonly elevationModel: ElevationModel;
  readonly buttonShape: ControlShape;
  readonly inputShape: ControlShape;
  readonly badgeShape: ControlShape;
  readonly switchShape: SwitchShapeTarget;
  readonly avatarShape: AvatarShapeTarget;
  readonly cardRadiusToken: CardRadiusToken;
  readonly cardRadiusRange: { readonly min: number; readonly max: number };
  readonly radiusMultiplier?: number | undefined;
  readonly expectZeroRadiusSharp?: boolean | undefined;
  readonly headingFontRole: FontRole;
  readonly uiFontRole: FontRole;
  readonly primarySansFont?: string | undefined;
  readonly headingLetterSpacing?: number | undefined;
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
}

interface Cycle2BrandEntry {
  readonly index: number;
  readonly id: string;
  readonly name: string;
  readonly config: VolouxConfig;
  readonly target: Cycle2BrandTarget;
}

interface Cycle2RubricScores {
  readonly configAndContrast: number;
  readonly canvasAndSurface: number;
  readonly step9Preservation: number;
  readonly step11AndTabs: number;
  readonly inkAndMuted: number;
  readonly borderAndInput: number;
  readonly shapeAndRadius: number;
  readonly typographyAndCasing: number;
  readonly presetAndDepth: number;
  readonly uniformity: number;
  readonly total: number;
}

interface Cycle2Evaluation {
  readonly index: number;
  readonly id: string;
  readonly name: string;
  readonly scores: Cycle2RubricScores;
  readonly brandStep9Actual: string;
  readonly brandStep11Actual: string;
  readonly mutedInkActual: string;
  readonly activeContrastFailures: number;
  readonly notes: readonly string[];
}

const OPAQUE_HEX_PATTERN = /^#[0-9a-f]{6}$/i;
const BROKEN_STYLE_PATTERN = /\b(?:NaN|undefined|null)\b|\[object\s/i;

const CYCLE2_BRAND_BENCHMARKS: readonly Cycle2BrandEntry[] = [
  {
    index: 37,
    id: "youtube",
    name: "YouTube",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#FF0033", neutral: "#717171" },
      typography: {
        fontFamily: { sans: ["Roboto", "YouTube Sans", "Inter", "system-ui", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 10 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#0F0F0F" },
        surface: { dark: "#212121" },
        surfaceRecessed: { dark: "#272727" },
        foreground: { dark: "#F1F1F1" },
        foregroundMuted: { dark: "#AAAAAA" },
        border: { dark: "#303030" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "semibold" },
        input: { emphasis: "outline", shape: "pill", borderless: false },
        card: { emphasis: "soft", radius: "lg" },
        badge: { emphasis: "solid", shape: "rounded" },
        tabs: { variant: "underline" },
        avatar: { shape: "circle" },
        switch: { shape: "pill" },
      },
    },
    target: {
      scheme: "dark",
      brandHex: "#FF0033",
      expectExactStep11: true,
      foregroundHex: "#F1F1F1",
      foregroundMutedHex: "#AAAAAA",
      canvasHex: "#0F0F0F",
      surfaceHex: "#212121",
      recessedHex: "#272727",
      borderWidth: 1,
      borderHex: "#303030",
      inputBorderless: false,
      surfaceMaterial: "matte",
      elevationModel: "none",
      buttonShape: "pill",
      inputShape: "pill",
      badgeShape: "rounded",
      switchShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "lg",
      cardRadiusRange: { min: 10, max: 16 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Roboto",
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
      cardEmphasis: "soft",
      buttonEmphasis: "solid",
      buttonWeight: "semibold",
      badgeEmphasis: "solid",
      inputEmphasis: "outline",
      tabsVariant: "underline",
    },
  },
  {
    index: 38,
    id: "instagram",
    name: "Instagram",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#E1306C", neutral: "#737373" },
      typography: {
        fontFamily: { sans: ["Instagram Sans", "Inter", "-apple-system", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 10 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#FAFAFA" },
        surfaceRecessed: { light: "#EFEFEF" },
        foreground: { light: "#262626" },
        foregroundMuted: { light: "#737373" },
        border: { light: "#DBDBDB" },
        semantic: { accent: "#0095F6" },
      },
      surface: { border: { width: 1, style: "hairline", opacity: 1, colorMode: "subtle" } },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "semibold" },
        input: { emphasis: "outline", shape: "rounded", borderless: false },
        card: { emphasis: "outline", radius: "lg" },
        badge: { emphasis: "solid", shape: "pill" },
        tabs: { variant: "underline" },
        avatar: { shape: "circle" },
        switch: { shape: "pill" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#E1306C",
      expectExactStep11: true,
      foregroundHex: "#262626",
      foregroundMutedHex: "#737373",
      canvasHex: "#FFFFFF",
      surfaceHex: "#FAFAFA",
      recessedHex: "#EFEFEF",
      borderWidth: 1,
      borderHex: "#DBDBDB",
      inputBorderless: false,
      surfaceMaterial: "matte",
      elevationModel: "none",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "pill",
      switchShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "lg",
      cardRadiusRange: { min: 10, max: 16 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Instagram Sans",
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "semibold",
      badgeEmphasis: "solid",
      inputEmphasis: "outline",
      tabsVariant: "underline",
    },
  },
  {
    index: 39,
    id: "x-twitter",
    name: "X (Twitter)",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#1D9BF0", neutral: "#71767B" },
      typography: {
        fontFamily: { sans: ["Chirp", "Inter", "-apple-system", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 12 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#000000" },
        surface: { dark: "#16181C" },
        surfaceRecessed: { dark: "#202327" },
        foreground: { dark: "#E7E9EA" },
        foregroundMuted: { dark: "#71767B" },
        border: { dark: "#2F3336" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "bold" },
        input: { emphasis: "soft", shape: "pill", borderless: true },
        card: { emphasis: "outline", radius: "lg" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "underline" },
        avatar: { shape: "circle" },
        switch: { shape: "pill" },
      },
    },
    target: {
      scheme: "dark",
      brandHex: "#1D9BF0",
      expectExactStep11: true,
      foregroundHex: "#E7E9EA",
      foregroundMutedHex: "#71767B",
      canvasHex: "#000000",
      surfaceHex: "#16181C",
      recessedHex: "#202327",
      borderWidth: 1,
      borderHex: "#2F3336",
      inputBorderless: true,
      surfaceMaterial: "matte",
      elevationModel: "none",
      buttonShape: "pill",
      inputShape: "pill",
      badgeShape: "pill",
      switchShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "lg",
      cardRadiusRange: { min: 12, max: 20 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Chirp",
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "bold",
      badgeEmphasis: "soft",
      inputEmphasis: "soft",
      tabsVariant: "underline",
    },
  },
  {
    index: 40,
    id: "linkedin",
    name: "LinkedIn",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#0A66C2", neutral: "#666666" },
      typography: {
        fontFamily: { sans: ["Inter", "-apple-system", "system-ui", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#F4F2EE" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#EDF3F8" },
        foreground: { light: "#191919" },
        foregroundMuted: { light: "#5E5E5E" },
        border: { light: "#E0DFDC" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "semibold" },
        input: { emphasis: "outline", shape: "rounded", borderless: false },
        card: { emphasis: "outline", radius: "md" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "underline" },
        avatar: { shape: "circle" },
        switch: { shape: "pill" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#0A66C2",
      expectExactStep11: true,
      foregroundHex: "#191919",
      foregroundMutedHex: "#5E5E5E",
      canvasHex: "#F4F2EE",
      surfaceHex: "#FFFFFF",
      recessedHex: "#EDF3F8",
      borderWidth: 1,
      borderHex: "#E0DFDC",
      inputBorderless: false,
      surfaceMaterial: "matte",
      elevationModel: "none",
      buttonShape: "pill",
      inputShape: "rounded",
      badgeShape: "pill",
      switchShape: "pill",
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
      buttonWeight: "semibold",
      badgeEmphasis: "soft",
      inputEmphasis: "outline",
      tabsVariant: "underline",
    },
  },
  {
    index: 41,
    id: "pinterest",
    name: "Pinterest",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "soft",
      palette: { brand: "#E60023", neutral: "#767676" },
      typography: {
        fontFamily: { sans: ["Pinterest Sans", "Inter", "-apple-system", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 10 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#E9E9E9" },
        foreground: { light: "#111111" },
        foregroundMuted: { light: "#5F5F5F" },
        border: { light: "#E2E2E2" },
      },
      surface: { border: { width: 1, style: "solid", opacity: 1, colorMode: "subtle" } },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "bold" },
        input: { emphasis: "soft", shape: "pill", borderless: true },
        card: { emphasis: "soft", radius: "xl" },
        badge: { emphasis: "solid", shape: "pill" },
        tabs: { variant: "pill" },
        avatar: { shape: "circle" },
        switch: { shape: "pill" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#E60023",
      expectExactStep11: true,
      foregroundHex: "#111111",
      foregroundMutedHex: "#5F5F5F",
      canvasHex: "#FFFFFF",
      surfaceHex: "#FFFFFF",
      recessedHex: "#E9E9E9",
      borderWidth: 1,
      borderHex: "#E2E2E2",
      inputBorderless: true,
      surfaceMaterial: "paper",
      elevationModel: "ambient-glow",
      buttonShape: "pill",
      inputShape: "pill",
      badgeShape: "pill",
      switchShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "xl",
      cardRadiusRange: { min: 20, max: 36 },
      headingFontRole: "display",
      uiFontRole: "sans",
      primarySansFont: "Pinterest Sans",
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
      cardEmphasis: "soft",
      buttonEmphasis: "solid",
      buttonWeight: "bold",
      badgeEmphasis: "solid",
      inputEmphasis: "soft",
      tabsVariant: "pill",
    },
  },
  {
    index: 42,
    id: "coinbase",
    name: "Coinbase",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#0052FF", neutral: "#5B616E" },
      typography: {
        fontFamily: { sans: ["Coinbase Sans", "Inter", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 10 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#EEF0F3" },
        surfaceRecessed: { light: "#F5F8FF" },
        foreground: { light: "#0A0B0D" },
        foregroundMuted: { light: "#5B616E" },
        border: { light: "#CFD6E0" },
      },
      typographyScale: { tabularNumerals: true, headingLetterSpacing: -0.02 },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "semibold" },
        input: { emphasis: "outline", shape: "rounded", borderless: false },
        card: { emphasis: "outline", radius: "lg" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "pill" },
        avatar: { shape: "circle" },
        switch: { shape: "pill" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#0052FF",
      expectExactStep11: true,
      foregroundHex: "#0A0B0D",
      foregroundMutedHex: "#5B616E",
      canvasHex: "#FFFFFF",
      surfaceHex: "#EEF0F3",
      recessedHex: "#F5F8FF",
      borderWidth: 1,
      borderHex: "#CFD6E0",
      inputBorderless: false,
      surfaceMaterial: "matte",
      elevationModel: "none",
      buttonShape: "pill",
      inputShape: "rounded",
      badgeShape: "pill",
      switchShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "lg",
      cardRadiusRange: { min: 10, max: 16 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Coinbase Sans",
      headingLetterSpacing: -0.02,
      tabularNumerals: true,
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "semibold",
      badgeEmphasis: "soft",
      inputEmphasis: "outline",
      tabsVariant: "pill",
    },
  },
  {
    index: 43,
    id: "monzo",
    name: "Monzo",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "elevated",
      palette: { brand: "#FF4F40", neutral: "#5A677A" },
      typography: {
        fontFamily: { sans: ["Inter", "-apple-system", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 10 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#F7F7F7" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#ECEEF2" },
        foreground: { light: "#14233C" },
        foregroundMuted: { light: "#5A677A" },
        border: { light: "#E1E5EB" },
      },
      typographyScale: { tabularNumerals: true },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "bold" },
        input: { emphasis: "outline", shape: "rounded", borderless: false },
        card: { emphasis: "outline", radius: "lg" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "segmented" },
        avatar: { shape: "circle" },
        switch: { shape: "pill" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#FF4F40",
      expectExactStep11: false,
      foregroundHex: "#14233C",
      foregroundMutedHex: "#5A677A",
      canvasHex: "#F7F7F7",
      surfaceHex: "#FFFFFF",
      recessedHex: "#ECEEF2",
      borderWidth: 1,
      borderHex: "#E1E5EB",
      inputBorderless: false,
      surfaceMaterial: "paper",
      elevationModel: "layered-shadow",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "pill",
      switchShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "lg",
      cardRadiusRange: { min: 12, max: 18 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Inter",
      tabularNumerals: true,
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "bold",
      badgeEmphasis: "soft",
      inputEmphasis: "outline",
      tabsVariant: "segmented",
    },
  },
  {
    index: 44,
    id: "revolut",
    name: "Revolut",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#FFFFFF", neutral: "#8B95A5" },
      typography: {
        fontFamily: { sans: ["Aeonik Pro", "Inter", "-apple-system", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 12 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#0B0E14" },
        surface: { dark: "#12151C" },
        surfaceRecessed: { dark: "#1B1F2A" },
        foreground: { dark: "#FFFFFF" },
        foregroundMuted: { dark: "#8B95A5" },
        border: { dark: "#262B38" },
        semantic: { accent: "#0075EB" },
      },
      typographyScale: { tabularNumerals: true },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "semibold" },
        input: { emphasis: "soft", shape: "rounded", borderless: true },
        card: { emphasis: "outline", radius: "xl" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "pill" },
        avatar: { shape: "circle" },
        switch: { shape: "pill" },
      },
    },
    target: {
      scheme: "dark",
      brandHex: "#FFFFFF",
      expectDarkBrandInk: true,
      expectExactStep11: true,
      foregroundHex: "#FFFFFF",
      foregroundMutedHex: "#8B95A5",
      canvasHex: "#0B0E14",
      surfaceHex: "#12151C",
      recessedHex: "#1B1F2A",
      borderWidth: 1,
      borderHex: "#262B38",
      inputBorderless: true,
      surfaceMaterial: "matte",
      elevationModel: "none",
      buttonShape: "pill",
      inputShape: "rounded",
      badgeShape: "pill",
      switchShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "xl",
      cardRadiusRange: { min: 16, max: 24 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Aeonik Pro",
      tabularNumerals: true,
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "semibold",
      badgeEmphasis: "soft",
      inputEmphasis: "soft",
      tabsVariant: "pill",
    },
  },
  {
    index: 45,
    id: "uber",
    name: "Uber",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#000000", neutral: "#545454" },
      typography: {
        fontFamily: { sans: ["Uber Move", "Inter", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      geometryScale: { radiusMultiplier: 1 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#EEEEEE" },
        surfaceRecessed: { light: "#F3F3F3" },
        foreground: { light: "#000000" },
        foregroundMuted: { light: "#545454" },
        border: { light: "#E2E2E2" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "semibold" },
        input: { emphasis: "soft", shape: "rounded", borderless: true },
        card: { emphasis: "soft", radius: "md" },
        badge: { emphasis: "solid", shape: "rounded" },
        tabs: { variant: "underline" },
        avatar: { shape: "circle" },
        switch: { shape: "pill" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#000000",
      expectExactStep11: true,
      foregroundHex: "#000000",
      foregroundMutedHex: "#545454",
      canvasHex: "#FFFFFF",
      surfaceHex: "#EEEEEE",
      recessedHex: "#F3F3F3",
      borderWidth: 1,
      borderHex: "#E2E2E2",
      inputBorderless: true,
      surfaceMaterial: "matte",
      elevationModel: "none",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "rounded",
      switchShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "md",
      cardRadiusRange: { min: 8, max: 8 },
      radiusMultiplier: 1,
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Uber Move",
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
      cardEmphasis: "soft",
      buttonEmphasis: "solid",
      buttonWeight: "semibold",
      badgeEmphasis: "solid",
      inputEmphasis: "soft",
      tabsVariant: "underline",
    },
  },
  {
    index: 46,
    id: "datadog",
    name: "Datadog",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "outlined",
      palette: { brand: "#632CA6", neutral: "#8E87A3" },
      typography: {
        fontFamily: { sans: ["National Web", "Inter", "system-ui", "sans-serif"] },
        baseSize: 13,
      },
      geometry: { spacingUnit: 4, radiusBase: 4 },
      geometryScale: { density: "compact", radiusMultiplier: 1 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#12111A" },
        surface: { dark: "#1B1926" },
        surfaceRecessed: { dark: "#15141F" },
        foreground: { dark: "#F2F0F7" },
        foregroundMuted: { dark: "#A59FB8" },
        border: { dark: "#2E2A40" },
      },
      typographyScale: {
        fontFamily: { mono: ["JetBrains Mono", "ui-monospace", "monospace"] },
        roles: { body: "sans", heading: "sans", ui: "mono" },
        tabularNumerals: true,
      },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "semibold" },
        input: { emphasis: "outline", shape: "rounded", borderless: false },
        card: { emphasis: "outline", radius: "md" },
        badge: { emphasis: "soft", shape: "rounded", textTransform: "uppercase" },
        tabs: { variant: "underline" },
        avatar: { shape: "rounded" },
        switch: { shape: "rounded" },
      },
    },
    target: {
      scheme: "dark",
      brandHex: "#632CA6",
      expectExactStep11: false,
      foregroundHex: "#F2F0F7",
      foregroundMutedHex: "#A59FB8",
      canvasHex: "#12111A",
      surfaceHex: "#1B1926",
      recessedHex: "#15141F",
      borderWidth: 1,
      borderHex: "#2E2A40",
      inputBorderless: false,
      surfaceMaterial: "matte",
      elevationModel: "none",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "rounded",
      switchShape: "rounded",
      avatarShape: "rounded",
      cardRadiusToken: "md",
      cardRadiusRange: { min: 4, max: 4 },
      radiusMultiplier: 1,
      headingFontRole: "sans",
      uiFontRole: "mono",
      primarySansFont: "National Web",
      tabularNumerals: true,
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "uppercase",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "semibold",
      badgeEmphasis: "soft",
      inputEmphasis: "outline",
      tabsVariant: "underline",
    },
  },
  {
    index: 47,
    id: "cloudflare",
    name: "Cloudflare",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "outlined",
      palette: { brand: "#F38020", neutral: "#595959" },
      typography: {
        fontFamily: { sans: ["Inter", "-apple-system", "system-ui", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 6 },
      geometryScale: { radiusMultiplier: 0.75 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#F6F6F6" },
        foreground: { light: "#1D1D1D" },
        foregroundMuted: { light: "#595959" },
        border: { light: "#D9D9D9" },
        semantic: { accent: "#0051C3" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "semibold" },
        input: { emphasis: "outline", shape: "rounded", borderless: false },
        card: { emphasis: "outline", radius: "md" },
        badge: { emphasis: "soft", shape: "rounded" },
        tabs: { variant: "underline" },
        avatar: { shape: "rounded" },
        switch: { shape: "pill" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#F38020",
      expectDarkBrandInk: true,
      expectExactStep11: false,
      foregroundHex: "#1D1D1D",
      foregroundMutedHex: "#595959",
      canvasHex: "#FFFFFF",
      surfaceHex: "#FFFFFF",
      recessedHex: "#F6F6F6",
      borderWidth: 1,
      borderHex: "#D9D9D9",
      inputBorderless: false,
      surfaceMaterial: "matte",
      elevationModel: "none",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "rounded",
      switchShape: "pill",
      avatarShape: "rounded",
      cardRadiusToken: "md",
      cardRadiusRange: { min: 4, max: 6 },
      radiusMultiplier: 0.75,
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
      tabsVariant: "underline",
    },
  },
  {
    index: 48,
    id: "prisma-console",
    name: "Prisma Console",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "outlined",
      palette: { brand: "#16A394", neutral: "#64748B" },
      typography: { fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] }, baseSize: 14 },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#0C111D" },
        surface: { dark: "#111827" },
        surfaceRecessed: { dark: "#182235" },
        foreground: { dark: "#F9FAFB" },
        foregroundMuted: { dark: "#94A3B8" },
        border: { dark: "#1F2937" },
      },
      typographyScale: {
        fontFamily: { mono: ["JetBrains Mono", "Fira Code", "ui-monospace", "monospace"] },
        roles: { body: "sans", heading: "sans", ui: "mono" },
        tabularNumerals: true,
      },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "semibold" },
        input: { emphasis: "outline", shape: "rounded", borderless: false },
        card: { emphasis: "outline", radius: "md" },
        badge: { emphasis: "outline", shape: "rounded" },
        tabs: { variant: "underline" },
        avatar: { shape: "rounded" },
        switch: { shape: "rounded" },
      },
    },
    target: {
      scheme: "dark",
      brandHex: "#16A394",
      expectExactStep11: true,
      foregroundHex: "#F9FAFB",
      foregroundMutedHex: "#94A3B8",
      canvasHex: "#0C111D",
      surfaceHex: "#111827",
      recessedHex: "#182235",
      borderWidth: 1,
      borderHex: "#1F2937",
      inputBorderless: false,
      surfaceMaterial: "matte",
      elevationModel: "none",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "rounded",
      switchShape: "rounded",
      avatarShape: "rounded",
      cardRadiusToken: "md",
      cardRadiusRange: { min: 4, max: 8 },
      headingFontRole: "sans",
      uiFontRole: "mono",
      primarySansFont: "Inter",
      tabularNumerals: true,
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "semibold",
      badgeEmphasis: "outline",
      inputEmphasis: "outline",
      tabsVariant: "underline",
    },
  },
  {
    index: 49,
    id: "dropbox",
    name: "Dropbox",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#0061FF", neutral: "#635B55" },
      typography: {
        fontFamily: { sans: ["Atlas Grotesk", "Inter", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 0 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#F7F5F2" },
        surfaceRecessed: { light: "#EFECE6" },
        foreground: { light: "#1E1919" },
        foregroundMuted: { light: "#635B55" },
        border: { light: "#DFDBD3" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "sharp", fontWeight: "semibold" },
        input: { emphasis: "outline", shape: "sharp", borderless: false },
        card: { emphasis: "soft", radius: "none" },
        badge: { emphasis: "soft", shape: "sharp" },
        tabs: { variant: "underline" },
        avatar: { shape: "square" },
        switch: { shape: "sharp" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#0061FF",
      expectExactStep11: true,
      foregroundHex: "#1E1919",
      foregroundMutedHex: "#635B55",
      canvasHex: "#FFFFFF",
      surfaceHex: "#F7F5F2",
      recessedHex: "#EFECE6",
      borderWidth: 1,
      borderHex: "#DFDBD3",
      inputBorderless: false,
      surfaceMaterial: "matte",
      elevationModel: "none",
      buttonShape: "sharp",
      inputShape: "sharp",
      badgeShape: "sharp",
      switchShape: "sharp",
      avatarShape: "square",
      cardRadiusToken: "none",
      cardRadiusRange: { min: 0, max: 0 },
      expectZeroRadiusSharp: true,
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Atlas Grotesk",
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
      cardEmphasis: "soft",
      buttonEmphasis: "solid",
      buttonWeight: "semibold",
      badgeEmphasis: "soft",
      inputEmphasis: "outline",
      tabsVariant: "underline",
    },
  },
  {
    index: 50,
    id: "bumble",
    name: "Bumble",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "soft",
      palette: { brand: "#FFC629", neutral: "#6B6B6B" },
      typography: {
        fontFamily: { sans: ["Circular", "Plus Jakarta Sans", "Inter", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 12 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#F7F7F7" },
        foreground: { light: "#1C1C1C" },
        foregroundMuted: { light: "#5E5E5E" },
        border: { light: "#EAEAEA" },
      },
      surface: { border: { width: 1, style: "solid", opacity: 1, colorMode: "subtle" } },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "bold" },
        input: { emphasis: "soft", shape: "pill", borderless: true },
        card: { emphasis: "soft", radius: "xl" },
        badge: { emphasis: "solid", shape: "pill" },
        tabs: { variant: "pill" },
        avatar: { shape: "circle" },
        switch: { shape: "pill" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#FFC629",
      expectDarkBrandInk: true,
      expectExactStep11: false,
      foregroundHex: "#1C1C1C",
      foregroundMutedHex: "#5E5E5E",
      canvasHex: "#FFFFFF",
      surfaceHex: "#FFFFFF",
      recessedHex: "#F7F7F7",
      borderWidth: 1,
      borderHex: "#EAEAEA",
      inputBorderless: true,
      surfaceMaterial: "paper",
      elevationModel: "ambient-glow",
      buttonShape: "pill",
      inputShape: "pill",
      badgeShape: "pill",
      switchShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "xl",
      cardRadiusRange: { min: 24, max: 44 },
      headingFontRole: "display",
      uiFontRole: "sans",
      primarySansFont: "Circular",
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
      cardEmphasis: "soft",
      buttonEmphasis: "solid",
      buttonWeight: "bold",
      badgeEmphasis: "solid",
      inputEmphasis: "soft",
      tabsVariant: "pill",
    },
  },
  {
    index: 51,
    id: "strava",
    name: "Strava",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#FC4C02", neutral: "#60606B" },
      typography: {
        fontFamily: { sans: ["Maison Neue", "Inter", "system-ui", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 6 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#F7F7FA" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#EFEFF5" },
        foreground: { light: "#242428" },
        foregroundMuted: { light: "#60606B" },
        border: { light: "#DFDFE8" },
      },
      typographyScale: { tabularNumerals: true, headingLetterSpacing: -0.02 },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "bold", textTransform: "none" },
        input: { emphasis: "outline", shape: "rounded", borderless: false },
        card: { emphasis: "outline", radius: "md" },
        badge: { emphasis: "solid", shape: "rounded", textTransform: "uppercase" },
        tabs: { variant: "underline" },
        avatar: { shape: "circle" },
        switch: { shape: "pill" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#FC4C02",
      expectExactStep11: false,
      foregroundHex: "#242428",
      foregroundMutedHex: "#60606B",
      canvasHex: "#F7F7FA",
      surfaceHex: "#FFFFFF",
      recessedHex: "#EFEFF5",
      borderWidth: 1,
      borderHex: "#DFDFE8",
      inputBorderless: false,
      surfaceMaterial: "matte",
      elevationModel: "none",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "rounded",
      switchShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "md",
      cardRadiusRange: { min: 4, max: 8 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Maison Neue",
      headingLetterSpacing: -0.02,
      tabularNumerals: true,
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "uppercase",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "bold",
      badgeEmphasis: "solid",
      inputEmphasis: "outline",
      tabsVariant: "underline",
    },
  },
  {
    index: 52,
    id: "bbc-news",
    name: "BBC News",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "editorial",
      palette: { brand: "#B80000", neutral: "#545658" },
      typography: {
        fontFamily: { sans: ["BBC Reith Sans", "Inter", "Helvetica Neue", "sans-serif"] },
        baseSize: 16,
      },
      geometry: { spacingUnit: 4, radiusBase: 0 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#F6F6F6" },
        surfaceRecessed: { light: "#ECECEC" },
        foreground: { light: "#141414" },
        foregroundMuted: { light: "#545658" },
        border: { light: "#D8D8D8" },
      },
      typographyScale: {
        fontFamily: { serif: ["BBC Reith Serif", "Georgia", "serif"] },
        roles: { body: "sans", heading: "serif", ui: "sans" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "sharp", fontWeight: "bold", textTransform: "none" },
        input: { emphasis: "outline", shape: "sharp", borderless: false },
        card: { emphasis: "outline", radius: "none" },
        badge: { emphasis: "solid", shape: "sharp", textTransform: "uppercase" },
        tabs: { variant: "underline" },
        avatar: { shape: "square" },
        switch: { shape: "sharp" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#B80000",
      expectExactStep11: true,
      foregroundHex: "#141414",
      foregroundMutedHex: "#545658",
      canvasHex: "#FFFFFF",
      surfaceHex: "#F6F6F6",
      recessedHex: "#ECECEC",
      borderWidth: 1,
      borderHex: "#D8D8D8",
      inputBorderless: false,
      surfaceMaterial: "paper",
      elevationModel: "none",
      buttonShape: "sharp",
      inputShape: "sharp",
      badgeShape: "sharp",
      switchShape: "sharp",
      avatarShape: "square",
      cardRadiusToken: "none",
      cardRadiusRange: { min: 0, max: 0 },
      expectZeroRadiusSharp: true,
      headingFontRole: "serif",
      uiFontRole: "sans",
      primarySansFont: "BBC Reith Sans",
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "uppercase",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "bold",
      badgeEmphasis: "solid",
      inputEmphasis: "outline",
      tabsVariant: "underline",
    },
  },
  {
    index: 53,
    id: "ikea",
    name: "IKEA",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#0058A3", neutral: "#484848" },
      typography: {
        fontFamily: { sans: ["Noto IKEA", "Inter", "Helvetica Neue", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#F5F5F5" },
        surfaceRecessed: { light: "#EBEBEB" },
        foreground: { light: "#111111" },
        foregroundMuted: { light: "#484848" },
        border: { light: "#DFDFDF" },
        semantic: { accent: "#FFDB00" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "bold", textTransform: "none" },
        input: { emphasis: "outline", shape: "pill", borderless: false },
        card: { emphasis: "soft", radius: "md" },
        badge: { emphasis: "solid", shape: "sharp", textTransform: "uppercase" },
        tabs: { variant: "underline" },
        avatar: { shape: "circle" },
        switch: { shape: "pill" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#0058A3",
      expectExactStep11: true,
      foregroundHex: "#111111",
      foregroundMutedHex: "#484848",
      canvasHex: "#FFFFFF",
      surfaceHex: "#F5F5F5",
      recessedHex: "#EBEBEB",
      borderWidth: 1,
      borderHex: "#DFDFDF",
      inputBorderless: false,
      surfaceMaterial: "matte",
      elevationModel: "none",
      buttonShape: "pill",
      inputShape: "pill",
      badgeShape: "sharp",
      switchShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "md",
      cardRadiusRange: { min: 4, max: 10 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Noto IKEA",
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "uppercase",
      cardEmphasis: "soft",
      buttonEmphasis: "solid",
      buttonWeight: "bold",
      badgeEmphasis: "solid",
      inputEmphasis: "outline",
      tabsVariant: "underline",
    },
  },
  {
    index: 54,
    id: "cyberpunk-hud",
    name: "Cyberpunk HUD",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "cyber-neon",
      palette: { brand: "#FCEE0A", neutral: "#6E7A8A" },
      typography: {
        fontFamily: { sans: ["Rajdhani", "Inter", "system-ui", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 0 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#0A0A0F" },
        surface: { dark: "#12121C" },
        surfaceRecessed: { dark: "#07070B" },
        foreground: { dark: "#F4F4F8" },
        foregroundMuted: { dark: "#00F0FF" },
      },
      typographyScale: {
        fontFamily: { mono: ["Rajdhani Mono", "JetBrains Mono", "ui-monospace", "monospace"] },
        roles: { body: "mono", heading: "mono", ui: "mono" },
        headingTransform: "uppercase",
        uiTransform: "uppercase",
        tabularNumerals: true,
      },
      defaults: {
        button: {
          emphasis: "solid",
          shape: "sharp",
          fontWeight: "bold",
          textTransform: "uppercase",
        },
        input: { emphasis: "outline", shape: "sharp", borderless: false },
        card: { emphasis: "outline", radius: "none" },
        badge: { emphasis: "solid", shape: "sharp", textTransform: "uppercase" },
        tabs: { variant: "underline" },
        avatar: { shape: "square" },
        switch: { shape: "sharp" },
      },
    },
    target: {
      scheme: "dark",
      brandHex: "#FCEE0A",
      expectDarkBrandInk: true,
      expectExactStep11: true,
      foregroundHex: "#F4F4F8",
      foregroundMutedHex: "#00F0FF",
      canvasHex: "#0A0A0F",
      surfaceHex: "#12121C",
      recessedHex: "#07070B",
      borderWidth: 1.5,
      borderIsNeonEdge: true,
      inputBorderless: false,
      surfaceMaterial: "matte",
      elevationModel: "neon-glow",
      buttonShape: "sharp",
      inputShape: "sharp",
      badgeShape: "sharp",
      switchShape: "sharp",
      avatarShape: "square",
      cardRadiusToken: "none",
      cardRadiusRange: { min: 0, max: 0 },
      expectZeroRadiusSharp: true,
      headingFontRole: "mono",
      uiFontRole: "mono",
      tabularNumerals: true,
      headingTransform: "uppercase",
      buttonTransform: "uppercase",
      badgeTransform: "uppercase",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "bold",
      badgeEmphasis: "solid",
      inputEmphasis: "outline",
      tabsVariant: "underline",
    },
  },
  {
    index: 55,
    id: "braun-et66",
    name: "Braun ET66",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "skeuomorphic",
      palette: { brand: "#E85D04", neutral: "#78787D" },
      typography: {
        fontFamily: { sans: ["Helvetica Neue", "Inter", "Arial", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      geometryScale: { radiusMultiplier: 0.5 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#1E1E20" },
        surface: { dark: "#28282B" },
        surfaceRecessed: { dark: "#161618" },
        foreground: { dark: "#F2F2F0" },
        foregroundMuted: { dark: "#98989D" },
        border: { dark: "#3A3A3F" },
      },
      typographyScale: { tabularNumerals: true },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "semibold" },
        input: { emphasis: "outline", shape: "rounded", borderless: false },
        card: { emphasis: "outline", radius: "md" },
        badge: { emphasis: "solid", shape: "rounded", textTransform: "uppercase" },
        tabs: { variant: "segmented" },
        avatar: { shape: "rounded" },
        switch: { shape: "rounded" },
      },
    },
    target: {
      scheme: "dark",
      brandHex: "#E85D04",
      expectExactStep11: true,
      foregroundHex: "#F2F2F0",
      foregroundMutedHex: "#98989D",
      canvasHex: "#1E1E20",
      surfaceHex: "#28282B",
      recessedHex: "#161618",
      borderWidth: 1,
      borderHex: "#3A3A3F",
      inputBorderless: false,
      surfaceMaterial: "metallic",
      elevationModel: "bevel-tactile",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "rounded",
      switchShape: "rounded",
      avatarShape: "rounded",
      cardRadiusToken: "md",
      cardRadiusRange: { min: 4, max: 4 },
      radiusMultiplier: 0.5,
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Helvetica Neue",
      tabularNumerals: true,
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "uppercase",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "semibold",
      badgeEmphasis: "solid",
      inputEmphasis: "outline",
      tabsVariant: "segmented",
    },
  },
  {
    index: 56,
    id: "steam",
    name: "Steam",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#66C0F4", neutral: "#8F98A0" },
      typography: {
        fontFamily: { sans: ["Motiva Sans", "Inter", "system-ui", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 4 },
      geometryScale: { radiusMultiplier: 0.75 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#1B2838" },
        surface: { dark: "#2A475E" },
        surfaceRecessed: { dark: "#171A21" },
        foreground: { dark: "#C7D5E0" },
        foregroundMuted: { dark: "#8F98A0" },
        border: { dark: "#3B5B78" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "semibold" },
        input: { emphasis: "outline", shape: "rounded", borderless: false },
        card: { emphasis: "outline", radius: "md" },
        badge: { emphasis: "soft", shape: "rounded", textTransform: "uppercase" },
        tabs: { variant: "underline" },
        avatar: { shape: "square" },
        switch: { shape: "rounded" },
      },
    },
    target: {
      scheme: "dark",
      brandHex: "#66C0F4",
      expectDarkBrandInk: true,
      expectExactStep11: true,
      foregroundHex: "#C7D5E0",
      foregroundMutedHex: "#8F98A0",
      canvasHex: "#1B2838",
      surfaceHex: "#2A475E",
      recessedHex: "#171A21",
      borderWidth: 1,
      borderHex: "#3B5B78",
      inputBorderless: false,
      surfaceMaterial: "matte",
      elevationModel: "none",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "rounded",
      switchShape: "rounded",
      avatarShape: "square",
      cardRadiusToken: "md",
      cardRadiusRange: { min: 2, max: 4 },
      radiusMultiplier: 0.75,
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Motiva Sans",
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "uppercase",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "semibold",
      badgeEmphasis: "soft",
      inputEmphasis: "outline",
      tabsVariant: "underline",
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

function findSwitchThumbAfter(
  tags: readonly ParsedTag[],
  switchTrack: ParsedTag,
): ParsedTag | undefined {
  return tags.find(
    (tag) =>
      tag.startIndex > switchTrack.startIndex &&
      tag.tagName === "span" &&
      tag.attrs.get("aria-hidden") !== "true",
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
  const trimmed = value.trim();
  if (trimmed === "0") {
    return 0;
  }
  const match = /^(-?[\d.]+)em$/i.exec(trimmed);
  if (match?.[1] !== undefined) {
    return Number(match[1]);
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
      (normalized.includes("reith serif") ||
        normalized.includes("newsreader") ||
        normalized.includes("georgia") ||
        normalized.includes("palatino") ||
        normalized.includes("spectral"))
    );
  }
  if (role === "mono") {
    return (
      normalized.includes("mono") ||
      normalized.includes("jetbrains") ||
      normalized.includes("fira code") ||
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

function isInputFrameBorderless(tag: ParsedTag | undefined): boolean {
  if (tag === undefined) {
    return false;
  }
  const bw = tag.styles.get("border-width");
  return bw === undefined || parseCssPx(bw) === 0;
}

function renderCycle2MiniAppSsr(entry: Cycle2BrandEntry): string {
  return renderToStaticMarkup(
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
            createElement(Badge, { label: "Live", tone: "brand", testId: "bench-badge" }),
          ),
        },
        createElement(
          Text,
          { testId: "bench-text-primary" },
          `${entry.name} primary interface copy`,
        ),
        createElement(
          Text,
          { muted: true, testId: "bench-text-muted" },
          `${entry.name} secondary metadata copy`,
        ),
        createElement(StatCard, {
          label: "Active Metric",
          value: "$48,920",
          delta: "+18.4%",
          deltaTone: "success",
          testId: "bench-stat-card",
        }),
        createElement(Tabs, {
          ariaLabel: `${entry.name} tabs`,
          testId: "bench-tabs",
          items: [
            { value: "overview", label: "Overview", content: "Overview panel" },
            { value: "activity", label: "Activity", content: "Activity panel" },
          ],
        }),
        createElement(TextField, {
          ariaLabel: `${entry.name} field`,
          placeholder: "Search...",
          testId: "bench-input",
        }),
        createElement(Switch, {
          ariaLabel: `${entry.name} switch`,
          checked: true,
          label: "Auto-sync",
          testId: "bench-switch",
        }),
        createElement(Checkbox, {
          ariaLabel: `${entry.name} checkbox`,
          checked: true,
          label: "Enable alerts",
          testId: "bench-checkbox",
        }),
        createElement(Button, { testId: "bench-button" }, "Primary Action"),
      ),
    ),
  );
}

function scoreCycle2Brand(entry: Cycle2BrandEntry): Cycle2Evaluation {
  const { target } = entry;
  const validation = ConfigController.validate(entry.config);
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
  const cardRecipe: SurfaceRecipe = SurfaceRecipeController.resolve(tokens, {
    tier: resolved.defaults.card.tier,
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

  const html = renderCycle2MiniAppSsr(entry);
  const tags = parseOpenTags(html);

  const cardTag = findTagByTestId(tags, "bench-card");
  const statCardHostTag = findTagByTestId(tags, "bench-stat-card");
  const statCardSurfaceTag =
    statCardHostTag !== undefined ? findNextSurfaceAfter(tags, statCardHostTag) : undefined;
  const headingTag = findTagByTestId(tags, "bench-heading");
  const primaryTextTag = findTagByTestId(tags, "bench-text-primary");
  const mutedTextTag = findTagByTestId(tags, "bench-text-muted");
  const badgeTag = findTagByTestId(tags, "bench-badge");
  const buttonHostTag = findTagByTestId(tags, "bench-button");
  const buttonSurfaceTag =
    buttonHostTag !== undefined ? findNextSurfaceAfter(tags, buttonHostTag) : undefined;
  const inputRootTag = findTagByTestId(tags, "bench-input-root");
  const inputSurfaceTag =
    inputRootTag !== undefined ? findNextSurfaceAfter(tags, inputRootTag) : undefined;
  const inputFieldTag = findTagByTestId(tags, "bench-input");
  const switchHostTag = findTagByTestId(tags, "bench-switch");
  const switchTrackTag =
    switchHostTag !== undefined ? findNextSurfaceAfter(tags, switchHostTag) : undefined;
  const switchThumbTag =
    switchTrackTag !== undefined ? findSwitchThumbAfter(tags, switchTrackTag) : undefined;
  const checkboxHostTag = findTagByTestId(tags, "bench-checkbox");
  const checkboxSurfaceTag =
    checkboxHostTag !== undefined ? findNextSurfaceAfter(tags, checkboxHostTag) : undefined;
  const avatarDiscTag = findTagByTestId(tags, "bench-avatar-disc");
  const tabListTag = findTagByTestId(tags, "bench-tabs-tablist");
  const activeTabTag = findTagByTestId(tags, "bench-tabs-tab-overview");

  // ---------------------------------------------------------------------------
  // Criterion 1: Config Validity & Active-Scheme Contrast Audit (10 pts)
  // ---------------------------------------------------------------------------
  let configAndContrast = 0;
  if (validation.ok) {
    configAndContrast += 4;
  } else {
    notes.push(`config validation failed: ${JSON.stringify(validation.issues)}`);
  }

  if (
    activeSchemeFailures.length === 0 &&
    guard.passes(btnRecipe.foregroundColor, btnRecipe.backgroundColor, "text")
  ) {
    configAndContrast += 6;
  } else {
    const failedPairs = activeSchemeFailures.map((f) => f.pair).join(",");
    notes.push(`contrast failures=${String(activeSchemeFailures.length)} [${failedPairs}]`);
  }

  // ---------------------------------------------------------------------------
  // Criterion 2: Canvas & Surface Background Fidelity (10 pts)
  // ---------------------------------------------------------------------------
  let canvasAndSurface = 0;
  const canvasDist = oklchDistance(schemeTokens.canvas, target.canvasHex);
  if (canvasDist <= 0.015) {
    canvasAndSurface += 3;
  } else {
    notes.push(`canvas dist ${canvasDist.toFixed(4)}`);
  }

  const surfaceTokenDist = oklchDistance(schemeTokens.surface, target.surfaceHex);
  const cardRecipeDist = oklchDistance(cardRecipe.backgroundColor, target.surfaceHex);
  if (surfaceTokenDist <= 0.015 && cardRecipeDist <= 0.015) {
    canvasAndSurface += 3;
  } else {
    notes.push(
      `surface dist token=${surfaceTokenDist.toFixed(4)} recipe=${cardRecipeDist.toFixed(4)}`,
    );
  }

  const ssrCardBg = cardTag?.styles.get("background-color") ?? "";
  const ssrStatBg = statCardSurfaceTag?.styles.get("background-color") ?? "";
  const ssrCardBgOk = ssrCardBg.length > 0 && oklchDistance(ssrCardBg, target.surfaceHex) <= 0.015;
  const ssrStatBgOk = ssrStatBg.length > 0 && oklchDistance(ssrStatBg, target.surfaceHex) <= 0.015;
  if (ssrCardBgOk && ssrStatBgOk) {
    canvasAndSurface += 2;
  } else {
    notes.push(`SSR card/stat bg mismatch (card=${ssrCardBg}, stat=${ssrStatBg})`);
  }

  const recessedTokenDist = oklchDistance(schemeTokens.surfaceRecessed, target.recessedHex);
  const recessedRecipeDist = oklchDistance(recessedRecipe.backgroundColor, target.recessedHex);
  if (recessedTokenDist <= 0.015 && recessedRecipeDist <= 0.015) {
    canvasAndSurface += 2;
  } else {
    notes.push(
      `recessed dist token=${recessedTokenDist.toFixed(4)} recipe=${recessedRecipeDist.toFixed(4)}`,
    );
  }

  // ---------------------------------------------------------------------------
  // Criterion 3: Exact Brand step9 Preservation on Button, Switch & Checkbox (Fix 1) (10 pts)
  // ---------------------------------------------------------------------------
  let step9Preservation = 0;
  const brandStep9 = schemeTokens.ramps.brand.step9;
  const ssrBtnBg = buttonSurfaceTag?.styles.get("background-color") ?? "";
  const ssrSwitchBg = switchTrackTag?.styles.get("background-color") ?? "";
  const ssrCheckboxBg = checkboxSurfaceTag?.styles.get("background-color") ?? "";

  if (
    oklchDistance(brandStep9, target.brandHex) <= 0.02 &&
    oklchDistance(btnRecipe.backgroundColor, target.brandHex) <= 0.02 &&
    ssrBtnBg.length > 0 &&
    oklchDistance(ssrBtnBg, target.brandHex) <= 0.02
  ) {
    step9Preservation += 4;
  } else {
    notes.push(`Button step9 mismatch (token=${brandStep9}, ssr=${ssrBtnBg})`);
  }

  if (ssrSwitchBg.length > 0 && oklchDistance(ssrSwitchBg, target.brandHex) <= 0.02) {
    step9Preservation += 3;
  } else {
    notes.push(`Checked Switch washout (ssr=${ssrSwitchBg} vs brand=${target.brandHex})`);
  }

  if (ssrCheckboxBg.length > 0 && oklchDistance(ssrCheckboxBg, target.brandHex) <= 0.02) {
    step9Preservation += 3;
  } else {
    notes.push(`Checked Checkbox washout (ssr=${ssrCheckboxBg} vs brand=${target.brandHex})`);
  }

  // ---------------------------------------------------------------------------
  // Criterion 4: Accessible Brand step11 Ink & Active Tabs Fidelity (Fix 2) (10 pts)
  // ---------------------------------------------------------------------------
  let step11AndTabs = 0;
  const brandStep11 = schemeTokens.ramps.brand.step11;
  const brandStep1 = schemeTokens.ramps.brand.step1;
  const step11PassesStep1 = guard.passes(brandStep11, brandStep1, "text");
  if (step11PassesStep1) {
    step11AndTabs += 3;
  } else {
    notes.push(`step11 ${brandStep11} fails contrast on step1 ${brandStep1}`);
  }

  const step11BrandDist = oklchDistance(brandStep11, target.brandHex);
  if (target.expectExactStep11) {
    if (step11BrandDist <= 0.02) {
      step11AndTabs += 4;
    } else {
      notes.push(
        `expected exact step11=${target.brandHex}, got ${brandStep11} (d=${step11BrandDist.toFixed(4)})`,
      );
    }
  } else if (guard.passes(brandStep11, schemeTokens.canvas, "text")) {
    step11AndTabs += 4;
  } else {
    notes.push(`fallback step11 ${brandStep11} fails contrast on canvas ${schemeTokens.canvas}`);
  }

  let activeTabOk = false;
  if (tabListTag !== undefined && activeTabTag !== undefined) {
    const activeTabColor = activeTabTag.styles.get("color") ?? "";
    const activeTabBg = activeTabTag.styles.get("background-color") ?? "";
    if (target.tabsVariant === "segmented") {
      const wrapper = findPrecedingSurfaceBefore(
        tags,
        tabListTag,
        (tag) =>
          tag.attrs.get("data-vx-surface") === "recessed" &&
          tag.attrs.get("data-vx-emphasis") === "soft",
      );
      activeTabOk =
        wrapper !== undefined &&
        activeTabBg.length > 0 &&
        oklchDistance(activeTabBg, brandStep9) <= 0.015 &&
        activeTabColor.length > 0 &&
        oklchDistance(activeTabColor, schemeTokens.ramps.brand.onSolid) <= 0.015;
    } else if (target.tabsVariant === "underline") {
      const listBorderBottom = parseCssPx(tabListTag.styles.get("border-bottom-width"));
      const tabBorderBottom = parseCssPx(activeTabTag.styles.get("border-bottom-width"));
      activeTabOk =
        listBorderBottom === 1 &&
        tabBorderBottom === 2 &&
        activeTabColor.length > 0 &&
        oklchDistance(activeTabColor, brandStep11) <= 0.015;
    } else if (target.tabsVariant === "pill") {
      const tabRadius = parseCssPx(activeTabTag.styles.get("border-radius"));
      activeTabOk =
        tabRadius >= 999 &&
        activeTabBg.length > 0 &&
        activeTabBg !== "transparent" &&
        activeTabColor.length > 0 &&
        oklchDistance(activeTabColor, brandStep11) <= 0.015;
    } else {
      activeTabOk =
        activeTabColor.length > 0 && oklchDistance(activeTabColor, brandStep11) <= 0.015;
    }
  }
  if (activeTabOk) {
    step11AndTabs += 3;
  } else {
    notes.push(`SSR active Tab mismatch (variant=${target.tabsVariant})`);
  }

  // ---------------------------------------------------------------------------
  // Criterion 5: Primary & Muted/Secondary Ink Fidelity (Fix 3) (10 pts)
  // ---------------------------------------------------------------------------
  let inkAndMuted = 0;
  const ssrPrimaryTextColor = primaryTextTag?.styles.get("color") ?? "";
  const fgTokenDist = oklchDistance(schemeTokens.foreground, target.foregroundHex);
  const fgSsrOk =
    ssrPrimaryTextColor.length > 0 &&
    oklchDistance(ssrPrimaryTextColor, target.foregroundHex) <= 0.015;
  if (fgTokenDist <= 0.015 && fgSsrOk) {
    inkAndMuted += 4;
  } else {
    notes.push(
      `foreground mismatch (token=${schemeTokens.foreground}, ssr=${ssrPrimaryTextColor})`,
    );
  }

  const ssrMutedTextColor = mutedTextTag?.styles.get("color") ?? "";
  const mutedTokenDist = oklchDistance(schemeTokens.foregroundMuted, target.foregroundMutedHex);
  const mutedSsrOk =
    ssrMutedTextColor.length > 0 &&
    oklchDistance(ssrMutedTextColor, target.foregroundMutedHex) <= 0.015;
  if (mutedTokenDist <= 0.015 && mutedSsrOk) {
    inkAndMuted += 4;
  } else {
    notes.push(
      `foregroundMuted mismatch (token=${schemeTokens.foregroundMuted}, ssr=${ssrMutedTextColor}, target=${target.foregroundMutedHex})`,
    );
  }

  const onSolidL = ColorSpaceController.parseToOklch(btnRecipe.foregroundColor).l;
  const polarityOk = target.expectDarkBrandInk === true ? onSolidL < 0.35 : onSolidL > 0.65;
  if (polarityOk && guard.passes(btnRecipe.foregroundColor, brandStep9, "text")) {
    inkAndMuted += 2;
  } else {
    notes.push(
      `brand onSolid polarity/contrast failed (${btnRecipe.foregroundColor}, L=${onSolidL.toFixed(2)})`,
    );
  }

  // ---------------------------------------------------------------------------
  // Criterion 6: Border Color & defaults.input.borderless on Resting TextField (Fix 4) (10 pts)
  // ---------------------------------------------------------------------------
  let borderAndInput = 0;
  if (target.borderIsNeonEdge === true) {
    const ssrCardBorderColor = cardTag?.styles.get("border-color") ?? "";
    const neonOk =
      cardRecipe.borderStyle === "neon-edge" &&
      cardRecipe.borderWidth >= target.borderWidth &&
      oklchDistance(cardRecipe.borderColor, target.brandHex) <= 0.02 &&
      ssrCardBorderColor.length > 0 &&
      oklchDistance(ssrCardBorderColor, target.brandHex) <= 0.02;
    if (neonOk) {
      borderAndInput += 5;
    } else {
      notes.push(
        `neon-edge border mismatch (style=${cardRecipe.borderStyle}, color=${cardRecipe.borderColor}, ssr=${ssrCardBorderColor})`,
      );
    }
  } else if (target.borderWidth === 0) {
    if (cardRecipe.borderWidth === 0 && isTagBorderless(cardTag)) {
      borderAndInput += 5;
    } else {
      notes.push("borderless card mismatch");
    }
  } else if (target.borderHex !== undefined) {
    const ssrCardBorderWidth = parseCssPx(cardTag?.styles.get("border-width"));
    const ssrCardBorderColor = cardTag?.styles.get("border-color") ?? "";
    const borderOk =
      cardRecipe.borderWidth === target.borderWidth &&
      ssrCardBorderWidth === target.borderWidth &&
      OPAQUE_HEX_PATTERN.test(cardRecipe.borderColor) &&
      oklchDistance(cardRecipe.borderColor, target.borderHex) <= 0.02 &&
      ssrCardBorderColor.length > 0 &&
      !ssrCardBorderColor.startsWith("rgba(") &&
      oklchDistance(ssrCardBorderColor, target.borderHex) <= 0.02;
    if (borderOk) {
      borderAndInput += 5;
    } else {
      notes.push(
        `border mismatch (recipe=${cardRecipe.borderColor}/${String(cardRecipe.borderWidth)}, ssr=${ssrCardBorderColor}/${String(ssrCardBorderWidth)})`,
      );
    }
  }

  const inputBorderWidth = parseCssPx(inputSurfaceTag?.styles.get("border-width"));
  if (target.inputBorderless) {
    if (resolved.defaults.input.borderless && isInputFrameBorderless(inputSurfaceTag)) {
      borderAndInput += 5;
    } else {
      notes.push(
        `expected borderless resting TextField, got border-width=${String(inputBorderWidth)}px`,
      );
    }
  } else if (
    !resolved.defaults.input.borderless &&
    Number.isFinite(inputBorderWidth) &&
    inputBorderWidth >= 1
  ) {
    borderAndInput += 5;
  } else {
    notes.push(
      `expected bordered resting TextField, got border-width=${String(inputBorderWidth)}px`,
    );
  }

  // ---------------------------------------------------------------------------
  // Criterion 7: Button, Badge, Switch Shapes, Card Radius & radiusMultiplier (Fixes 4 & 5) (10 pts)
  // ---------------------------------------------------------------------------
  let shapeAndRadius = 0;
  const ssrBtnRadius = parseCssPx(buttonSurfaceTag?.styles.get("border-radius"));
  const ssrInputRadius = parseCssPx(inputSurfaceTag?.styles.get("border-radius"));
  const ssrBadgeRadius = parseCssPx(badgeTag?.styles.get("border-radius"));
  const ssrSwitchTrackRadius = parseCssPx(switchTrackTag?.styles.get("border-radius"));
  const ssrSwitchThumbRadius = parseCssPx(switchThumbTag?.styles.get("border-radius"));
  const ssrCardRadius = parseCssPx(cardTag?.styles.get("border-radius"));
  const ssrStatCardRadius = parseCssPx(statCardSurfaceTag?.styles.get("border-radius"));
  const ssrAvatarRadius = parseCssPx(avatarDiscTag?.styles.get("border-radius"));
  const expectedCardRadius = tokens.radii[target.cardRadiusToken];

  if (
    matchesControlShape(ssrBtnRadius, target.buttonShape) &&
    matchesControlShape(ssrInputRadius, target.inputShape) &&
    matchesControlShape(ssrBadgeRadius, target.badgeShape)
  ) {
    shapeAndRadius += 2;
  } else {
    notes.push(
      `control shapes mismatch (btn=${String(ssrBtnRadius)}, in=${String(ssrInputRadius)}, badge=${String(ssrBadgeRadius)})`,
    );
  }

  let switchShapeOk = false;
  if (resolved.defaults.switch.shape === target.switchShape) {
    if (target.switchShape === "sharp") {
      switchShapeOk = ssrSwitchTrackRadius === 0 && ssrSwitchThumbRadius === 0;
    } else if (target.switchShape === "rounded") {
      const expectedTrack = tokens.radii.sm;
      const expectedThumb = Math.max(2, tokens.radii.xs);
      switchShapeOk =
        ssrSwitchTrackRadius === expectedTrack && ssrSwitchThumbRadius === expectedThumb;
    } else {
      switchShapeOk = ssrSwitchTrackRadius >= 999 && ssrSwitchThumbRadius >= 999;
    }
  }
  if (switchShapeOk) {
    shapeAndRadius += 3;
  } else {
    notes.push(
      `SSR Switch shape mismatch (expected=${target.switchShape}, track=${String(ssrSwitchTrackRadius)}px, thumb=${String(ssrSwitchThumbRadius)}px)`,
    );
  }

  const cardRadiusOk =
    resolved.defaults.card.radius === target.cardRadiusToken &&
    ssrCardRadius === expectedCardRadius &&
    ssrStatCardRadius === expectedCardRadius &&
    ssrCardRadius >= target.cardRadiusRange.min &&
    ssrCardRadius <= target.cardRadiusRange.max &&
    matchesAvatarShape(ssrAvatarRadius, target.avatarShape);
  if (cardRadiusOk) {
    shapeAndRadius += 3;
  } else {
    notes.push(
      `Card/Avatar radius mismatch (card=${String(ssrCardRadius)}, stat=${String(ssrStatCardRadius)}, expected=${String(expectedCardRadius)}, avatar=${String(ssrAvatarRadius)})`,
    );
  }

  let radiusScaleOk = true;
  if (target.radiusMultiplier !== undefined) {
    const expectedEffective = Math.round(
      entry.config.geometry.radiusBase * target.radiusMultiplier,
    );
    if (
      Math.abs(resolved.geometry.radiusMultiplier - target.radiusMultiplier) > 0.001 ||
      resolved.geometry.radiusBase !== expectedEffective
    ) {
      radiusScaleOk = false;
      notes.push(
        `radiusMultiplier mismatch (mult=${String(resolved.geometry.radiusMultiplier)}, base=${String(resolved.geometry.radiusBase)} vs ${String(expectedEffective)})`,
      );
    }
  }
  if (target.expectZeroRadiusSharp === true) {
    if (tokens.radii.none !== 0 || tokens.radii.md !== 0 || tokens.radii.full !== 9999) {
      radiusScaleOk = false;
      notes.push(
        `zero-radius invariant failed (none=${String(tokens.radii.none)}, md=${String(tokens.radii.md)}, full=${String(tokens.radii.full)})`,
      );
    }
  }
  if (radiusScaleOk) {
    shapeAndRadius += 2;
  }

  // ---------------------------------------------------------------------------
  // Criterion 8: Typography Families, Heading Weight/Tracking & Badge Casing (10 pts)
  // ---------------------------------------------------------------------------
  let typographyAndCasing = 0;
  const ssrHeadingFont = headingTag?.styles.get("font-family");
  const ssrHeadingWeight = Number(headingTag?.styles.get("font-weight"));
  const expectedHeadingWeight = resolved.typography.weights.bold;
  if (
    matchesFontRole(ssrHeadingFont, target.headingFontRole, target.primarySansFont) &&
    ssrHeadingWeight === expectedHeadingWeight
  ) {
    typographyAndCasing += 4;
  } else {
    notes.push(
      `Heading font/weight mismatch (font="${ssrHeadingFont ?? ""}", weight=${String(ssrHeadingWeight)} vs ${String(expectedHeadingWeight)})`,
    );
  }

  const ssrHeadingLs = parseCssEm(headingTag?.styles.get("letter-spacing"));
  const trackingOk =
    target.headingLetterSpacing !== undefined
      ? Number.isFinite(ssrHeadingLs) &&
        Math.abs(ssrHeadingLs - target.headingLetterSpacing) <= 0.002
      : Number.isFinite(ssrHeadingLs);
  const tabularOk =
    target.tabularNumerals === undefined ||
    resolved.typography.tabularNumerals === target.tabularNumerals;
  if (trackingOk && tabularOk) {
    typographyAndCasing += 2;
  } else {
    notes.push(`Heading tracking/tabular mismatch (ls=${String(ssrHeadingLs)}em)`);
  }

  const ssrButtonFont = buttonSurfaceTag?.styles.get("font-family");
  const ssrBadgeFont = badgeTag?.styles.get("font-family");
  if (
    matchesFontRole(ssrButtonFont, target.uiFontRole, target.primarySansFont) &&
    matchesFontRole(ssrBadgeFont, target.uiFontRole, target.primarySansFont)
  ) {
    typographyAndCasing += 2;
  } else {
    notes.push(
      `UI font role mismatch (btn="${ssrButtonFont ?? ""}", badge="${ssrBadgeFont ?? ""}")`,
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
    typographyAndCasing += 2;
  } else {
    notes.push(
      `Casing mismatch (H=${ssrHeadingTransform}, Btn=${ssrButtonTransform}, Badge=${ssrBadgeTransform})`,
    );
  }

  // ---------------------------------------------------------------------------
  // Criterion 9: Style Preset & Visual Depth Fidelity (10 pts)
  // ---------------------------------------------------------------------------
  let presetAndDepth = 0;
  if (
    resolved.preset === entry.config.preset &&
    html.includes(`data-vx-preset="${entry.config.preset}"`) &&
    resolved.surface.material === target.surfaceMaterial
  ) {
    presetAndDepth += 3;
  } else {
    notes.push(
      `preset/material mismatch (preset=${resolved.preset}, material=${resolved.surface.material})`,
    );
  }

  const elevationModelOk = resolved.surface.elevation.model === target.elevationModel;
  const elevationPhysicsOk =
    target.elevationModel === "none"
      ? cardRecipe.boxShadow === "none" && cardRecipe.elevationShadowRadius === 0
      : cardRecipe.boxShadow !== "none" && cardRecipe.boxShadow.length > 0;
  if (elevationModelOk && elevationPhysicsOk) {
    presetAndDepth += 4;
  } else {
    notes.push(
      `elevation depth mismatch (model=${resolved.surface.elevation.model}, boxShadow=${cardRecipe.boxShadow})`,
    );
  }

  const ssrCardEmphasis = cardTag?.attrs.get("data-vx-emphasis");
  const ssrBtnEmphasis = buttonSurfaceTag?.attrs.get("data-vx-emphasis");
  const ssrBtnWeight = Number(buttonSurfaceTag?.styles.get("font-weight"));
  const expectedBtnWeight = resolved.typography.weights[target.buttonWeight];
  const ssrBadgeEmphasis = badgeTag?.attrs.get("data-vx-emphasis");
  const ssrInputEmphasis = inputSurfaceTag?.attrs.get("data-vx-emphasis");
  if (
    ssrCardEmphasis === target.cardEmphasis &&
    ssrBtnEmphasis === target.buttonEmphasis &&
    ssrBtnWeight === expectedBtnWeight &&
    ssrBadgeEmphasis === target.badgeEmphasis &&
    ssrInputEmphasis === target.inputEmphasis
  ) {
    presetAndDepth += 3;
  } else {
    notes.push(
      `defaults mismatch (card=${ssrCardEmphasis ?? "none"}, btn=${ssrBtnEmphasis ?? "none"}/${String(ssrBtnWeight)}, badge=${ssrBadgeEmphasis ?? "none"}, input=${ssrInputEmphasis ?? "none"})`,
    );
  }

  // ---------------------------------------------------------------------------
  // Criterion 10: Cross-Component Uniformity Across All 10 Families (10 pts)
  // ---------------------------------------------------------------------------
  let uniformity = 0;
  const allFamiliesPresent =
    cardTag !== undefined &&
    statCardSurfaceTag !== undefined &&
    headingTag !== undefined &&
    primaryTextTag !== undefined &&
    mutedTextTag !== undefined &&
    buttonSurfaceTag !== undefined &&
    badgeTag !== undefined &&
    tabListTag !== undefined &&
    activeTabTag !== undefined &&
    inputFieldTag !== undefined &&
    inputSurfaceTag !== undefined &&
    switchTrackTag !== undefined &&
    checkboxSurfaceTag !== undefined &&
    avatarDiscTag !== undefined;
  if (allFamiliesPresent) {
    uniformity += 5;
  } else {
    notes.push("one or more of the 10 component families missing from SSR HTML");
  }

  let brokenStyleCount = 0;
  for (const tag of tags) {
    const rawStyle = tag.attrs.get("style");
    if (rawStyle !== undefined && BROKEN_STYLE_PATTERN.test(rawStyle)) {
      brokenStyleCount += 1;
    }
  }
  const controlsChecked =
    switchHostTag?.attrs.get("aria-checked") === "true" &&
    checkboxHostTag?.attrs.get("aria-checked") === "true";
  if (brokenStyleCount === 0 && controlsChecked) {
    uniformity += 5;
  } else {
    notes.push(
      `uniformity hygiene failed (brokenStyles=${String(brokenStyleCount)}, controlsChecked=${String(controlsChecked)})`,
    );
  }

  const total =
    configAndContrast +
    canvasAndSurface +
    step9Preservation +
    step11AndTabs +
    inkAndMuted +
    borderAndInput +
    shapeAndRadius +
    typographyAndCasing +
    presetAndDepth +
    uniformity;

  return {
    index: entry.index,
    id: entry.id,
    name: entry.name,
    scores: {
      configAndContrast,
      canvasAndSurface,
      step9Preservation,
      step11AndTabs,
      inkAndMuted,
      borderAndInput,
      shapeAndRadius,
      typographyAndCasing,
      presetAndDepth,
      uniformity,
      total,
    },
    brandStep9Actual: brandStep9,
    brandStep11Actual: brandStep11,
    mutedInkActual: schemeTokens.foregroundMuted,
    activeContrastFailures: activeSchemeFailures.length,
    notes,
  };
}

await describe("Cycle 2 20-Brand Benchmark (#37–#56) Across All 10 Component Families", async () => {
  await it("validates all 20 Cycle 2 brand pure VolouxConfig JSON definitions cleanly", () => {
    assert.equal(CYCLE2_BRAND_BENCHMARKS.length, 20);
    for (const brand of CYCLE2_BRAND_BENCHMARKS) {
      const validation = ConfigController.validate(brand.config);
      assert.equal(
        validation.ok,
        true,
        `#${String(brand.index)} ${brand.name} config failed validation: ${JSON.stringify(validation.issues)}`,
      );
    }
  });

  await it("renders all 10 component families cleanly via renderToStaticMarkup for all 20 brands", () => {
    for (const brand of CYCLE2_BRAND_BENCHMARKS) {
      const html = renderCycle2MiniAppSsr(brand);
      assert.ok(html.length > 0, `${brand.name} rendered empty HTML`);
      assert.ok(html.includes(`data-vx-preset="${brand.config.preset}"`));
      assert.ok(html.includes('data-testid="bench-card"'));
      assert.ok(html.includes('data-testid="bench-stat-card"'));
      assert.ok(html.includes('data-testid="bench-heading"'));
      assert.ok(html.includes('data-testid="bench-text-primary"'));
      assert.ok(html.includes('data-testid="bench-text-muted"'));
      assert.ok(html.includes('data-testid="bench-button"'));
      assert.ok(html.includes('data-testid="bench-badge"'));
      assert.ok(html.includes('data-testid="bench-tabs-tablist"'));
      assert.ok(html.includes('data-testid="bench-input"'));
      assert.ok(html.includes('data-testid="bench-switch"'));
      assert.ok(html.includes('data-testid="bench-checkbox"'));
      assert.ok(html.includes('data-testid="bench-avatar-disc"'));
    }
  });

  await it("verifies Cycle 2 Fixes 1–5 across targeted brands (step9 on Switch/Checkbox, step11 on Tabs, foregroundMuted, borderless TextField, switch shape & radiusMultiplier)", () => {
    // Fix 1: Bumble yellow #FFC629, Cyberpunk #FCEE0A, Steam #66C0F4 preserve exact step9 on Button, Switch, Checkbox
    for (const id of ["bumble", "cyberpunk-hud", "steam", "uber"]) {
      const entry = CYCLE2_BRAND_BENCHMARKS.find((b) => b.id === id);
      assert.ok(entry !== undefined);
      const tags = parseOpenTags(renderCycle2MiniAppSsr(entry));
      const btnHost = findTagByTestId(tags, "bench-button");
      const swHost = findTagByTestId(tags, "bench-switch");
      const cbHost = findTagByTestId(tags, "bench-checkbox");
      const btnSurface = btnHost !== undefined ? findNextSurfaceAfter(tags, btnHost) : undefined;
      const swSurface = swHost !== undefined ? findNextSurfaceAfter(tags, swHost) : undefined;
      const cbSurface = cbHost !== undefined ? findNextSurfaceAfter(tags, cbHost) : undefined;
      const expected = entry.target.brandHex;
      assert.ok(
        oklchDistance(btnSurface?.styles.get("background-color") ?? "", expected) <= 0.02,
        `${entry.name} Button background must preserve exact step9`,
      );
      assert.ok(
        oklchDistance(swSurface?.styles.get("background-color") ?? "", expected) <= 0.02,
        `${entry.name} checked Switch track must preserve exact step9 without step10 washout`,
      );
      assert.ok(
        oklchDistance(cbSurface?.styles.get("background-color") ?? "", expected) <= 0.02,
        `${entry.name} checked Checkbox indicator must preserve exact step9 without step10 washout`,
      );
    }

    // Fix 2: Exact step11 on active Tabs for Uber, Cyberpunk HUD, Steam; accessible fallback for Bumble
    for (const id of ["uber", "cyberpunk-hud", "steam"]) {
      const entry = CYCLE2_BRAND_BENCHMARKS.find((b) => b.id === id);
      assert.ok(entry !== undefined);
      const tags = parseOpenTags(renderCycle2MiniAppSsr(entry));
      const activeTab = findTagByTestId(tags, "bench-tabs-tab-overview");
      assert.ok(
        oklchDistance(activeTab?.styles.get("color") ?? "", entry.target.brandHex) <= 0.02,
        `${entry.name} active Tab must preserve exact brand step11`,
      );
    }
    const bumble = CYCLE2_BRAND_BENCHMARKS.find((b) => b.id === "bumble");
    assert.ok(bumble !== undefined);
    const bumbleTokens = TokenCompilerController.compile(ConfigController.resolve(bumble.config));
    const bumbleGuard = new ContrastGuardModel("standard");
    assert.ok(
      bumbleGuard.passes(bumbleTokens.light.ramps.brand.step11, bumbleTokens.light.canvas, "text"),
      "Bumble step11 must fall back to an accessible contrast ink on white canvas",
    );

    // Fix 3: Custom foregroundMuted renders verbatim on muted Text
    for (const id of ["monzo", "cyberpunk-hud", "braun-et66", "steam"]) {
      const entry = CYCLE2_BRAND_BENCHMARKS.find((b) => b.id === id);
      assert.ok(entry !== undefined);
      const tags = parseOpenTags(renderCycle2MiniAppSsr(entry));
      const mutedText = findTagByTestId(tags, "bench-text-muted");
      assert.ok(
        oklchDistance(mutedText?.styles.get("color") ?? "", entry.target.foregroundMutedHex) <=
          0.015,
        `${entry.name} muted Text must render exact foregroundMuted ${entry.target.foregroundMutedHex}`,
      );
    }

    // Fix 4a: Borderless resting TextField (Pinterest, Uber, Bumble)
    for (const id of ["pinterest", "uber", "bumble"]) {
      const entry = CYCLE2_BRAND_BENCHMARKS.find((b) => b.id === id);
      assert.ok(entry !== undefined);
      const tags = parseOpenTags(renderCycle2MiniAppSsr(entry));
      const inputRoot = findTagByTestId(tags, "bench-input-root");
      const inputSurface =
        inputRoot !== undefined ? findNextSurfaceAfter(tags, inputRoot) : undefined;
      assert.ok(
        isInputFrameBorderless(inputSurface),
        `${entry.name} resting TextField must be borderless when defaults.input.borderless is true`,
      );
    }

    // Fix 4b: Sharp Switch shape (Dropbox, BBC News, Cyberpunk HUD)
    for (const id of ["dropbox", "bbc-news", "cyberpunk-hud"]) {
      const entry = CYCLE2_BRAND_BENCHMARKS.find((b) => b.id === id);
      assert.ok(entry !== undefined);
      const tags = parseOpenTags(renderCycle2MiniAppSsr(entry));
      const swHost = findTagByTestId(tags, "bench-switch");
      const swTrack = swHost !== undefined ? findNextSurfaceAfter(tags, swHost) : undefined;
      const swThumb = swTrack !== undefined ? findSwitchThumbAfter(tags, swTrack) : undefined;
      assert.equal(parseCssPx(swTrack?.styles.get("border-radius")), 0);
      assert.equal(parseCssPx(swThumb?.styles.get("border-radius")), 0);
    }

    // Fix 5: geometryScale.radiusMultiplier override (Braun ET66: 8 * 0.5 = 4px)
    const braun = CYCLE2_BRAND_BENCHMARKS.find((b) => b.id === "braun-et66");
    assert.ok(braun !== undefined);
    const braunResolved = ConfigController.resolve(braun.config);
    assert.equal(braunResolved.geometry.radiusMultiplier, 0.5);
    assert.equal(braunResolved.geometry.radiusBase, 4);
  });

  await it("achieves >= 99/100 deterministic 10-criterion fidelity score and 0 active-scheme contrast failures for all 20 Cycle 2 brands", (t) => {
    const evaluations = CYCLE2_BRAND_BENCHMARKS.map((brand) => scoreCycle2Brand(brand));

    for (const result of evaluations) {
      const s = result.scores;
      const noteSuffix = result.notes.length > 0 ? ` | notes=${result.notes.join("; ")}` : "";
      t.diagnostic(
        `#${String(result.index)} ${result.name}: ${String(s.total)}/100 [C1=${String(s.configAndContrast)} C2=${String(s.canvasAndSurface)} C3=${String(s.step9Preservation)} C4=${String(s.step11AndTabs)} C5=${String(s.inkAndMuted)} C6=${String(s.borderAndInput)} C7=${String(s.shapeAndRadius)} C8=${String(s.typographyAndCasing)} C9=${String(s.presetAndDepth)} C10=${String(s.uniformity)}] | step9=${result.brandStep9Actual} step11=${result.brandStep11Actual} muted=${result.mutedInkActual} | contrastFails=${String(result.activeContrastFailures)}${noteSuffix}`,
      );
    }

    const averageScore =
      evaluations.reduce((sum, item) => sum + item.scores.total, 0) / evaluations.length;
    t.diagnostic(`Cycle 2 20-Brand Mean Fidelity Score: ${averageScore.toFixed(2)}/100`);

    for (const result of evaluations) {
      assert.equal(
        result.activeContrastFailures,
        0,
        `#${String(result.index)} ${result.name} had ${String(result.activeContrastFailures)} active-scheme contrast failures`,
      );
      assert.ok(
        result.scores.total >= 99,
        `#${String(result.index)} ${result.name} scored ${String(result.scores.total)}/100 (< 99). Breakdown: ${JSON.stringify(result.scores)}. Notes: ${result.notes.join("; ")}`,
      );
    }

    assert.ok(
      averageScore >= 99,
      `Expected Cycle 2 20-brand mean >= 99, got ${averageScore.toFixed(2)}`,
    );
  });
});
