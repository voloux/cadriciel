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

interface Cycle3BrandTarget {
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

interface Cycle3BrandEntry {
  readonly index: number;
  readonly id: string;
  readonly name: string;
  readonly config: VolouxConfig;
  readonly target: Cycle3BrandTarget;
}

interface Cycle3RubricScores {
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

interface Cycle3Evaluation {
  readonly index: number;
  readonly id: string;
  readonly name: string;
  readonly scores: Cycle3RubricScores;
  readonly brandStep9Actual: string;
  readonly brandStep11Actual: string;
  readonly mutedInkActual: string;
  readonly activeContrastFailures: number;
  readonly notes: readonly string[];
}

const OPAQUE_HEX_PATTERN = /^#[0-9a-f]{6}$/i;
const BROKEN_STYLE_PATTERN = /\b(?:NaN|undefined|null)\b|\[object\s/i;

const CYCLE3_BRAND_BENCHMARKS: readonly Cycle3BrandEntry[] = [
  {
    index: 57,
    id: "booking-com",
    name: "Booking.com",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "elevated",
      palette: { brand: "#006CE4", neutral: "#595959" },
      typography: {
        fontFamily: { sans: ["BlinkMacSystemFont", "Inter", "Segoe UI", "Roboto", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#F5F5F5" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#EBF3FF" },
        foreground: { light: "#1A1A1A" },
        foregroundMuted: { light: "#595959" },
        border: { light: "#E7E7E7" },
        semantic: { accent: "#003580" },
      },
      typographyScale: { tabularNumerals: true },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "semibold" },
        input: { emphasis: "outline", shape: "rounded", borderless: false },
        card: { emphasis: "outline", radius: "md" },
        badge: { emphasis: "soft", shape: "rounded" },
        tabs: { variant: "underline" },
        avatar: { shape: "circle" },
        switch: { shape: "pill" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#006CE4",
      expectExactStep11: true,
      foregroundHex: "#1A1A1A",
      foregroundMutedHex: "#595959",
      canvasHex: "#F5F5F5",
      surfaceHex: "#FFFFFF",
      recessedHex: "#EBF3FF",
      borderWidth: 1,
      borderHex: "#E7E7E7",
      inputBorderless: false,
      surfaceMaterial: "paper",
      elevationModel: "layered-shadow",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "rounded",
      switchShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "md",
      cardRadiusRange: { min: 8, max: 8 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "BlinkMacSystemFont",
      tabularNumerals: true,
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
    index: 58,
    id: "kickstarter",
    name: "Kickstarter",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "editorial",
      palette: { brand: "#05CE78", neutral: "#656969" },
      typography: {
        fontFamily: { sans: ["Maison Neue", "Inter", "Helvetica Neue", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 2 },
      geometryScale: { radiusMultiplier: 1 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FBFBFA" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#F0F0EE" },
        foreground: { light: "#282828" },
        foregroundMuted: { light: "#656969" },
        border: { light: "#DCDEDD" },
      },
      typographyScale: {
        fontFamily: { serif: ["Newsreader", "Georgia", "serif"] },
        roles: { body: "sans", heading: "serif", ui: "sans" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "semibold" },
        input: { emphasis: "outline", shape: "rounded", borderless: false },
        card: { emphasis: "outline", radius: "md" },
        badge: { emphasis: "soft", shape: "rounded" },
        tabs: { variant: "underline" },
        avatar: { shape: "square" },
        switch: { shape: "rounded" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#05CE78",
      expectDarkBrandInk: true,
      expectExactStep11: false,
      foregroundHex: "#282828",
      foregroundMutedHex: "#656969",
      canvasHex: "#FBFBFA",
      surfaceHex: "#FFFFFF",
      recessedHex: "#F0F0EE",
      borderWidth: 1,
      borderHex: "#DCDEDD",
      inputBorderless: false,
      surfaceMaterial: "paper",
      elevationModel: "none",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "rounded",
      switchShape: "rounded",
      avatarShape: "square",
      cardRadiusToken: "md",
      cardRadiusRange: { min: 2, max: 2 },
      radiusMultiplier: 1,
      headingFontRole: "serif",
      uiFontRole: "sans",
      primarySansFont: "Maison Neue",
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
    index: 59,
    id: "patreon",
    name: "Patreon",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#000000", neutral: "#5E5E5E" },
      typography: {
        fontFamily: { sans: ["Aktiv Grotesk", "Inter", "-apple-system", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 10 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#F5F4F2" },
        surfaceRecessed: { light: "#ECEAE6" },
        foreground: { light: "#141414" },
        foregroundMuted: { light: "#5E5E5E" },
        border: { light: "#E2DFDA" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "semibold" },
        input: { emphasis: "outline", shape: "rounded", borderless: false },
        card: { emphasis: "soft", radius: "lg" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "underline" },
        avatar: { shape: "circle" },
        switch: { shape: "pill" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#000000",
      expectExactStep11: true,
      foregroundHex: "#141414",
      foregroundMutedHex: "#5E5E5E",
      canvasHex: "#FFFFFF",
      surfaceHex: "#F5F4F2",
      recessedHex: "#ECEAE6",
      borderWidth: 1,
      borderHex: "#E2DFDA",
      inputBorderless: false,
      surfaceMaterial: "matte",
      elevationModel: "none",
      buttonShape: "pill",
      inputShape: "rounded",
      badgeShape: "pill",
      switchShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "lg",
      cardRadiusRange: { min: 8, max: 14 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Aktiv Grotesk",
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
    index: 60,
    id: "ghost",
    name: "Ghost",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "editorial",
      palette: { brand: "#15171A", neutral: "#5D6670" },
      typography: {
        fontFamily: { sans: ["Inter", "-apple-system", "system-ui", "sans-serif"] },
        baseSize: 16,
      },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      geometryScale: { radiusMultiplier: 0.75 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#F9FAFB" },
        surfaceRecessed: { light: "#F1F3F5" },
        foreground: { light: "#15171A" },
        foregroundMuted: { light: "#5D6670" },
        border: { light: "#E5E7EB" },
      },
      surface: { border: { width: 1, style: "hairline", opacity: 1, colorMode: "subtle" } },
      typographyScale: {
        fontFamily: { serif: ["Newsreader", "Georgia", "serif"] },
        roles: { body: "sans", heading: "serif", ui: "sans" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "semibold" },
        input: { emphasis: "outline", shape: "rounded", borderless: false },
        card: { emphasis: "outline", radius: "md" },
        badge: { emphasis: "soft", shape: "rounded" },
        tabs: { variant: "underline" },
        avatar: { shape: "circle" },
        switch: { shape: "pill" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#15171A",
      expectExactStep11: true,
      foregroundHex: "#15171A",
      foregroundMutedHex: "#5D6670",
      canvasHex: "#FFFFFF",
      surfaceHex: "#F9FAFB",
      recessedHex: "#F1F3F5",
      borderWidth: 1,
      borderHex: "#E5E7EB",
      inputBorderless: false,
      surfaceMaterial: "paper",
      elevationModel: "none",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "rounded",
      switchShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "md",
      cardRadiusRange: { min: 4, max: 8 },
      radiusMultiplier: 0.75,
      headingFontRole: "serif",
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
    index: 61,
    id: "obsidian",
    name: "Obsidian",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "outlined",
      palette: { brand: "#A882FF", neutral: "#A0A0A0" },
      typography: {
        fontFamily: { sans: ["Inter", "-apple-system", "system-ui", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 6 },
      geometryScale: { density: "compact", radiusMultiplier: 1 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#1E1E1E" },
        surface: { dark: "#262626" },
        surfaceRecessed: { dark: "#161616" },
        foreground: { dark: "#DADADA" },
        foregroundMuted: { dark: "#A0A0A0" },
        border: { dark: "#363636" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "medium" },
        input: { emphasis: "outline", shape: "rounded", borderless: false },
        card: { emphasis: "outline", radius: "md" },
        badge: { emphasis: "soft", shape: "rounded" },
        tabs: { variant: "underline" },
        avatar: { shape: "rounded" },
        switch: { shape: "pill" },
      },
    },
    target: {
      scheme: "dark",
      brandHex: "#A882FF",
      expectExactStep11: true,
      foregroundHex: "#DADADA",
      foregroundMutedHex: "#A0A0A0",
      canvasHex: "#1E1E1E",
      surfaceHex: "#262626",
      recessedHex: "#161616",
      borderWidth: 1,
      borderHex: "#363636",
      inputBorderless: false,
      surfaceMaterial: "matte",
      elevationModel: "none",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "rounded",
      switchShape: "pill",
      avatarShape: "rounded",
      cardRadiusToken: "md",
      cardRadiusRange: { min: 6, max: 6 },
      radiusMultiplier: 1,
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
    },
  },
  {
    index: 62,
    id: "proton",
    name: "Proton",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#6D4AFF", neutral: "#B4A9D6" },
      typography: {
        fontFamily: { sans: ["Inter", "-apple-system", "system-ui", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 10 },
      geometryScale: { radiusMultiplier: 1 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#1B1340" },
        surface: { dark: "#251B50" },
        surfaceRecessed: { dark: "#140E30" },
        foreground: { dark: "#FFFFFF" },
        foregroundMuted: { dark: "#B4A9D6" },
        border: { dark: "#382B6E" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "semibold" },
        input: { emphasis: "outline", shape: "rounded", borderless: false },
        card: { emphasis: "outline", radius: "md" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "pill" },
        avatar: { shape: "circle" },
        switch: { shape: "pill" },
      },
    },
    target: {
      scheme: "dark",
      brandHex: "#6D4AFF",
      expectExactStep11: false,
      foregroundHex: "#FFFFFF",
      foregroundMutedHex: "#B4A9D6",
      canvasHex: "#1B1340",
      surfaceHex: "#251B50",
      recessedHex: "#140E30",
      borderWidth: 1,
      borderHex: "#382B6E",
      inputBorderless: false,
      surfaceMaterial: "matte",
      elevationModel: "none",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "pill",
      switchShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "md",
      cardRadiusRange: { min: 10, max: 12 },
      radiusMultiplier: 1,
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
      tabsVariant: "pill",
    },
  },
  {
    index: 63,
    id: "wise",
    name: "Wise",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#9FE870", neutral: "#454745" },
      typography: {
        fontFamily: { sans: ["Inter", "-apple-system", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 12 },
      geometryScale: { radiusMultiplier: 1 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#F2F5F7" },
        surfaceRecessed: { light: "#E6ECEF" },
        foreground: { light: "#0E0F0C" },
        foregroundMuted: { light: "#454745" },
        border: { light: "#DCE2E6" },
      },
      typographyScale: { tabularNumerals: true },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "bold" },
        input: { emphasis: "outline", shape: "rounded", borderless: false },
        card: { emphasis: "soft", radius: "lg" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "pill" },
        avatar: { shape: "circle" },
        switch: { shape: "pill" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#9FE870",
      expectDarkBrandInk: true,
      expectExactStep11: false,
      foregroundHex: "#0E0F0C",
      foregroundMutedHex: "#454745",
      canvasHex: "#FFFFFF",
      surfaceHex: "#F2F5F7",
      recessedHex: "#E6ECEF",
      borderWidth: 1,
      borderHex: "#DCE2E6",
      inputBorderless: false,
      surfaceMaterial: "matte",
      elevationModel: "none",
      buttonShape: "pill",
      inputShape: "rounded",
      badgeShape: "pill",
      switchShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "lg",
      cardRadiusRange: { min: 14, max: 20 },
      radiusMultiplier: 1,
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Inter",
      tabularNumerals: true,
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
      cardEmphasis: "soft",
      buttonEmphasis: "solid",
      buttonWeight: "bold",
      badgeEmphasis: "soft",
      inputEmphasis: "outline",
      tabsVariant: "pill",
    },
  },
  {
    index: 64,
    id: "klarna",
    name: "Klarna",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "elevated",
      palette: { brand: "#FFB3C7", neutral: "#5C5856" },
      typography: {
        fontFamily: { sans: ["Klarna Text", "Inter", "-apple-system", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 12 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#F9F8F5" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#F1EFEA" },
        foreground: { light: "#0B051D" },
        foregroundMuted: { light: "#5C5856" },
        border: { light: "#E6E3DC" },
      },
      typographyScale: { tabularNumerals: true },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "bold" },
        input: { emphasis: "outline", shape: "rounded", borderless: false },
        card: { emphasis: "outline", radius: "lg" },
        badge: { emphasis: "solid", shape: "pill" },
        tabs: { variant: "pill" },
        avatar: { shape: "circle" },
        switch: { shape: "pill" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#FFB3C7",
      expectDarkBrandInk: true,
      expectExactStep11: false,
      foregroundHex: "#0B051D",
      foregroundMutedHex: "#5C5856",
      canvasHex: "#F9F8F5",
      surfaceHex: "#FFFFFF",
      recessedHex: "#F1EFEA",
      borderWidth: 1,
      borderHex: "#E6E3DC",
      inputBorderless: false,
      surfaceMaterial: "paper",
      elevationModel: "layered-shadow",
      buttonShape: "pill",
      inputShape: "rounded",
      badgeShape: "pill",
      switchShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "lg",
      cardRadiusRange: { min: 14, max: 20 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Klarna Text",
      tabularNumerals: true,
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "bold",
      badgeEmphasis: "solid",
      inputEmphasis: "outline",
      tabsVariant: "pill",
    },
  },
  {
    index: 65,
    id: "glossier",
    name: "Glossier",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "editorial",
      palette: { brand: "#F4C2C2", neutral: "#5C514F" },
      typography: {
        fontFamily: { sans: ["Apercu", "Inter", "Helvetica Neue", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 0 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#FAF6F5" },
        surfaceRecessed: { light: "#F3ECEA" },
        foreground: { light: "#111111" },
        foregroundMuted: { light: "#5C514F" },
        border: { light: "#E6DCD9" },
      },
      surface: { border: { width: 1, style: "hairline", opacity: 1, colorMode: "subtle" } },
      typographyScale: { roles: { body: "sans", heading: "sans", ui: "sans" } },
      defaults: {
        button: { emphasis: "solid", shape: "sharp", fontWeight: "semibold" },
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
      brandHex: "#F4C2C2",
      expectDarkBrandInk: true,
      expectExactStep11: false,
      foregroundHex: "#111111",
      foregroundMutedHex: "#5C514F",
      canvasHex: "#FFFFFF",
      surfaceHex: "#FAF6F5",
      recessedHex: "#F3ECEA",
      borderWidth: 1,
      borderHex: "#E6DCD9",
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
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Apercu",
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "uppercase",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "semibold",
      badgeEmphasis: "solid",
      inputEmphasis: "outline",
      tabsVariant: "underline",
    },
  },
  {
    index: 66,
    id: "polestar",
    name: "Polestar",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "outlined",
      palette: { brand: "#FF7500", neutral: "#54585A" },
      typography: {
        fontFamily: { sans: ["Polestar Unica77", "Helvetica Neue", "Inter", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 0 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#F4F4F2" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#E8E8E5" },
        foreground: { light: "#101820" },
        foregroundMuted: { light: "#54585A" },
        border: { light: "#D4D4D0" },
      },
      typographyScale: { tabularNumerals: true, headingLetterSpacing: -0.02 },
      defaults: {
        button: { emphasis: "solid", shape: "sharp", fontWeight: "medium" },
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
      brandHex: "#FF7500",
      expectDarkBrandInk: true,
      expectExactStep11: false,
      foregroundHex: "#101820",
      foregroundMutedHex: "#54585A",
      canvasHex: "#F4F4F2",
      surfaceHex: "#FFFFFF",
      recessedHex: "#E8E8E5",
      borderWidth: 1,
      borderHex: "#D4D4D0",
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
      primarySansFont: "Polestar Unica77",
      headingLetterSpacing: -0.02,
      tabularNumerals: true,
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "uppercase",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "medium",
      badgeEmphasis: "solid",
      inputEmphasis: "outline",
      tabsVariant: "underline",
    },
  },
  {
    index: 67,
    id: "vimeo",
    name: "Vimeo",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#1AB7EA", neutral: "#8A99AD" },
      typography: {
        fontFamily: { sans: ["Inter", "-apple-system", "system-ui", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 10 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#101622" },
        surface: { dark: "#1A2232" },
        surfaceRecessed: { dark: "#0B1018" },
        foreground: { dark: "#F5F7FA" },
        foregroundMuted: { dark: "#8A99AD" },
        border: { dark: "#2A364D" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "semibold" },
        input: { emphasis: "outline", shape: "rounded", borderless: false },
        card: { emphasis: "outline", radius: "lg" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "underline" },
        avatar: { shape: "circle" },
        switch: { shape: "pill" },
      },
    },
    target: {
      scheme: "dark",
      brandHex: "#1AB7EA",
      expectDarkBrandInk: true,
      expectExactStep11: true,
      foregroundHex: "#F5F7FA",
      foregroundMutedHex: "#8A99AD",
      canvasHex: "#101622",
      surfaceHex: "#1A2232",
      recessedHex: "#0B1018",
      borderWidth: 1,
      borderHex: "#2A364D",
      inputBorderless: false,
      surfaceMaterial: "matte",
      elevationModel: "none",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "pill",
      switchShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "lg",
      cardRadiusRange: { min: 10, max: 14 },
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
    index: 68,
    id: "trello",
    name: "Trello",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "elevated",
      palette: { brand: "#0079BF", neutral: "#5E6C84" },
      typography: {
        fontFamily: { sans: ["Charlie Text", "Inter", "-apple-system", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#F1F2F4" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#E4E6EA" },
        foreground: { light: "#172B4D" },
        foregroundMuted: { light: "#5E6C84" },
        border: { light: "#DFE1E6" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "semibold" },
        input: { emphasis: "outline", shape: "rounded", borderless: false },
        card: { emphasis: "outline", radius: "md" },
        badge: { emphasis: "soft", shape: "rounded" },
        tabs: { variant: "underline" },
        avatar: { shape: "circle" },
        switch: { shape: "pill" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#0079BF",
      expectExactStep11: true,
      foregroundHex: "#172B4D",
      foregroundMutedHex: "#5E6C84",
      canvasHex: "#F1F2F4",
      surfaceHex: "#FFFFFF",
      recessedHex: "#E4E6EA",
      borderWidth: 1,
      borderHex: "#DFE1E6",
      inputBorderless: false,
      surfaceMaterial: "paper",
      elevationModel: "layered-shadow",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "rounded",
      switchShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "md",
      cardRadiusRange: { min: 8, max: 8 },
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Charlie Text",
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
    index: 69,
    id: "mubi",
    name: "Mubi",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "editorial",
      palette: { brand: "#2D4BFF", neutral: "#9A9A9A" },
      typography: {
        fontFamily: { sans: ["Helvetica Neue", "Inter", "Arial", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 0 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#0B0B0B" },
        surface: { dark: "#161616" },
        surfaceRecessed: { dark: "#111111" },
        foreground: { dark: "#F5F5F5" },
        foregroundMuted: { dark: "#9A9A9A" },
        border: { dark: "#2A2A2A" },
      },
      typographyScale: {
        roles: { body: "sans", heading: "sans", ui: "sans" },
        headingTransform: "uppercase",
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
      brandHex: "#2D4BFF",
      expectExactStep11: false,
      foregroundHex: "#F5F5F5",
      foregroundMutedHex: "#9A9A9A",
      canvasHex: "#0B0B0B",
      surfaceHex: "#161616",
      recessedHex: "#111111",
      borderWidth: 1,
      borderHex: "#2A2A2A",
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
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Helvetica Neue",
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
    index: 70,
    id: "canva",
    name: "Canva",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#7D2AE8", neutral: "#5C6066" },
      typography: {
        fontFamily: { sans: ["Canva Sans", "Inter", "-apple-system", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 10 },
      geometryScale: { radiusMultiplier: 1 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#F2F3F5" },
        surfaceRecessed: { light: "#EBEDF0" },
        foreground: { light: "#0E1318" },
        foregroundMuted: { light: "#5C6066" },
        border: { light: "#DCE0E5" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "semibold" },
        input: { emphasis: "soft", shape: "rounded", borderless: true },
        card: { emphasis: "soft", radius: "md" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "pill" },
        avatar: { shape: "circle" },
        switch: { shape: "pill" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#7D2AE8",
      expectExactStep11: true,
      foregroundHex: "#0E1318",
      foregroundMutedHex: "#5C6066",
      canvasHex: "#FFFFFF",
      surfaceHex: "#F2F3F5",
      recessedHex: "#EBEDF0",
      borderWidth: 1,
      borderHex: "#DCE0E5",
      inputBorderless: true,
      surfaceMaterial: "matte",
      elevationModel: "none",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "pill",
      switchShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "md",
      cardRadiusRange: { min: 8, max: 12 },
      radiusMultiplier: 1,
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Canva Sans",
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
      cardEmphasis: "soft",
      buttonEmphasis: "solid",
      buttonWeight: "semibold",
      badgeEmphasis: "soft",
      inputEmphasis: "soft",
      tabsVariant: "pill",
    },
  },
  {
    index: 71,
    id: "webflow",
    name: "Webflow",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "outlined",
      palette: { brand: "#146EF5", neutral: "#A6A6A6" },
      typography: {
        fontFamily: { sans: ["Inter", "-apple-system", "system-ui", "sans-serif"] },
        baseSize: 13,
      },
      geometry: { spacingUnit: 4, radiusBase: 4 },
      geometryScale: { density: "compact", radiusMultiplier: 1 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#171717" },
        surface: { dark: "#232323" },
        surfaceRecessed: { dark: "#1C1C1C" },
        foreground: { dark: "#F5F5F5" },
        foregroundMuted: { dark: "#A6A6A6" },
        border: { dark: "#363636" },
      },
      typographyScale: { tabularNumerals: true },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "semibold" },
        input: { emphasis: "outline", shape: "rounded", borderless: false },
        card: { emphasis: "outline", radius: "md" },
        badge: { emphasis: "soft", shape: "rounded" },
        tabs: { variant: "underline" },
        avatar: { shape: "rounded" },
        switch: { shape: "rounded" },
      },
    },
    target: {
      scheme: "dark",
      brandHex: "#146EF5",
      expectExactStep11: false,
      foregroundHex: "#F5F5F5",
      foregroundMutedHex: "#A6A6A6",
      canvasHex: "#171717",
      surfaceHex: "#232323",
      recessedHex: "#1C1C1C",
      borderWidth: 1,
      borderHex: "#363636",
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
      uiFontRole: "sans",
      primarySansFont: "Inter",
      tabularNumerals: true,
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
    index: 72,
    id: "headspace",
    name: "Headspace",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "soft",
      palette: { brand: "#F47D31", neutral: "#5C544E" },
      typography: {
        fontFamily: { sans: ["Apercu", "Plus Jakarta Sans", "Inter", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 10 },
      geometryScale: { radiusMultiplier: 1 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#F9F4F2" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#F2EAE6" },
        foreground: { light: "#2B2523" },
        foregroundMuted: { light: "#5C544E" },
        border: { light: "#E8DFDA" },
      },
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
      brandHex: "#F47D31",
      expectDarkBrandInk: true,
      expectExactStep11: false,
      foregroundHex: "#2B2523",
      foregroundMutedHex: "#5C544E",
      canvasHex: "#F9F4F2",
      surfaceHex: "#FFFFFF",
      recessedHex: "#F2EAE6",
      borderWidth: 0,
      inputBorderless: true,
      surfaceMaterial: "paper",
      elevationModel: "ambient-glow",
      buttonShape: "pill",
      inputShape: "pill",
      badgeShape: "pill",
      switchShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "xl",
      cardRadiusRange: { min: 20, max: 20 },
      radiusMultiplier: 1,
      headingFontRole: "display",
      uiFontRole: "sans",
      primarySansFont: "Apercu",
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
    index: 73,
    id: "1password",
    name: "1Password",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "elevated",
      palette: { brand: "#0572EC", neutral: "#5A6577" },
      typography: {
        fontFamily: { sans: ["Inter", "-apple-system", "system-ui", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 10 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#F4F6F9" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#E8EEF5" },
        foreground: { light: "#152238" },
        foregroundMuted: { light: "#5A6577" },
        border: { light: "#D9E1EC" },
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
        badge: { emphasis: "soft", shape: "rounded" },
        tabs: { variant: "segmented" },
        avatar: { shape: "circle" },
        switch: { shape: "pill" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#0572EC",
      expectExactStep11: true,
      foregroundHex: "#152238",
      foregroundMutedHex: "#5A6577",
      canvasHex: "#F4F6F9",
      surfaceHex: "#FFFFFF",
      recessedHex: "#E8EEF5",
      borderWidth: 1,
      borderHex: "#D9E1EC",
      inputBorderless: false,
      surfaceMaterial: "paper",
      elevationModel: "layered-shadow",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "rounded",
      switchShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "md",
      cardRadiusRange: { min: 8, max: 12 },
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
      badgeEmphasis: "soft",
      inputEmphasis: "outline",
      tabsVariant: "segmented",
    },
  },
  {
    index: 74,
    id: "letterboxd",
    name: "Letterboxd",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#00E054", neutral: "#99AABB" },
      typography: {
        fontFamily: { sans: ["Graphik", "Inter", "-apple-system", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 4 },
      geometryScale: { radiusMultiplier: 1 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#14181C" },
        surface: { dark: "#2C3440" },
        surfaceRecessed: { dark: "#1B2228" },
        foreground: { dark: "#FFFFFF" },
        foregroundMuted: { dark: "#99AABB" },
        border: { dark: "#455060" },
      },
      typographyScale: { tabularNumerals: true },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "bold" },
        input: { emphasis: "outline", shape: "rounded", borderless: false },
        card: { emphasis: "outline", radius: "md" },
        badge: { emphasis: "solid", shape: "rounded", textTransform: "uppercase" },
        tabs: { variant: "underline" },
        avatar: { shape: "circle" },
        switch: { shape: "rounded" },
      },
    },
    target: {
      scheme: "dark",
      brandHex: "#00E054",
      expectDarkBrandInk: true,
      expectExactStep11: true,
      foregroundHex: "#FFFFFF",
      foregroundMutedHex: "#99AABB",
      canvasHex: "#14181C",
      surfaceHex: "#2C3440",
      recessedHex: "#1B2228",
      borderWidth: 1,
      borderHex: "#455060",
      inputBorderless: false,
      surfaceMaterial: "matte",
      elevationModel: "none",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "rounded",
      switchShape: "rounded",
      avatarShape: "circle",
      cardRadiusToken: "md",
      cardRadiusRange: { min: 4, max: 4 },
      radiusMultiplier: 1,
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Graphik",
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
    index: 75,
    id: "square",
    name: "Square",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#006AFF", neutral: "#595959" },
      typography: {
        fontFamily: { sans: ["Square Sans", "Inter", "-apple-system", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      geometryScale: { radiusMultiplier: 1 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#F7F7F7" },
        foreground: { light: "#1A1A1A" },
        foregroundMuted: { light: "#595959" },
        border: { light: "#E0E0E0" },
      },
      surface: { border: { width: 1, style: "hairline", opacity: 1, colorMode: "subtle" } },
      typographyScale: { tabularNumerals: true },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "semibold" },
        input: { emphasis: "soft", shape: "rounded", borderless: true },
        card: { emphasis: "outline", radius: "md" },
        badge: { emphasis: "soft", shape: "rounded" },
        tabs: { variant: "underline" },
        avatar: { shape: "rounded" },
        switch: { shape: "pill" },
      },
    },
    target: {
      scheme: "light",
      brandHex: "#006AFF",
      expectExactStep11: true,
      foregroundHex: "#1A1A1A",
      foregroundMutedHex: "#595959",
      canvasHex: "#FFFFFF",
      surfaceHex: "#FFFFFF",
      recessedHex: "#F7F7F7",
      borderWidth: 1,
      borderHex: "#E0E0E0",
      inputBorderless: true,
      surfaceMaterial: "matte",
      elevationModel: "none",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "rounded",
      switchShape: "pill",
      avatarShape: "rounded",
      cardRadiusToken: "md",
      cardRadiusRange: { min: 6, max: 10 },
      radiusMultiplier: 1,
      headingFontRole: "sans",
      uiFontRole: "sans",
      primarySansFont: "Square Sans",
      tabularNumerals: true,
      headingTransform: "none",
      buttonTransform: "none",
      badgeTransform: "none",
      cardEmphasis: "outline",
      buttonEmphasis: "solid",
      buttonWeight: "semibold",
      badgeEmphasis: "soft",
      inputEmphasis: "soft",
      tabsVariant: "underline",
    },
  },
  {
    index: 76,
    id: "framer",
    name: "Framer",
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "bento",
      palette: { brand: "#0099FF", neutral: "#888888" },
      typography: {
        fontFamily: { sans: ["Inter", "-apple-system", "system-ui", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 12 },
      geometryScale: { radiusMultiplier: 1 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#000000" },
        surface: { dark: "#111111" },
        surfaceRecessed: { dark: "#0A0A0A" },
        foreground: { dark: "#FFFFFF" },
        foregroundMuted: { dark: "#888888" },
        border: { dark: "#262626" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "semibold" },
        input: { emphasis: "outline", shape: "rounded", borderless: false },
        card: { emphasis: "outline", radius: "md" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "pill" },
        avatar: { shape: "circle" },
        switch: { shape: "pill" },
      },
    },
    target: {
      scheme: "dark",
      brandHex: "#0099FF",
      expectExactStep11: true,
      foregroundHex: "#FFFFFF",
      foregroundMutedHex: "#888888",
      canvasHex: "#000000",
      surfaceHex: "#111111",
      recessedHex: "#0A0A0A",
      borderWidth: 1,
      borderHex: "#262626",
      inputBorderless: false,
      surfaceMaterial: "matte",
      elevationModel: "layered-shadow",
      buttonShape: "rounded",
      inputShape: "rounded",
      badgeShape: "pill",
      switchShape: "pill",
      avatarShape: "circle",
      cardRadiusToken: "md",
      cardRadiusRange: { min: 12, max: 12 },
      radiusMultiplier: 1,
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
      tabsVariant: "pill",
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

function renderCycle3MiniAppSsr(entry: Cycle3BrandEntry): string {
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

function scoreCycle3Brand(entry: Cycle3BrandEntry): Cycle3Evaluation {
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

  const html = renderCycle3MiniAppSsr(entry);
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
  // Criterion 3: Exact Brand step9 Preservation on Button, Switch & Checkbox (10 pts)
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
  // Criterion 4: Accessible Brand step11 Ink & Active Tabs Fidelity (10 pts)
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
  // Criterion 5: Primary & Muted/Secondary Ink Fidelity (10 pts)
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
  // Criterion 6: Border Color & defaults.input.borderless on Resting TextField (10 pts)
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
  // Criterion 7: Button, Badge, Switch Shapes, Card Radius & radiusMultiplier (10 pts)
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

await describe("Cycle 3 Zero-Change Convergence Benchmark (#57–#76) Across All 10 Component Families", async () => {
  await it("validates all 20 unseen Cycle 3 brand pure VolouxConfig JSON definitions cleanly", () => {
    assert.equal(CYCLE3_BRAND_BENCHMARKS.length, 20);
    for (const brand of CYCLE3_BRAND_BENCHMARKS) {
      const validation = ConfigController.validate(brand.config);
      assert.equal(
        validation.ok,
        true,
        `#${String(brand.index)} ${brand.name} config failed validation: ${JSON.stringify(validation.issues)}`,
      );
    }
  });

  await it("renders all 10 component families cleanly via renderToStaticMarkup for all 20 brands", () => {
    for (const brand of CYCLE3_BRAND_BENCHMARKS) {
      const html = renderCycle3MiniAppSsr(brand);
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

  await it("verifies zero-change convergence across unseen high-luminance pastels, dark/light brand step11, custom foregroundMuted, borderless inputs, sharp/rounded switches, and radiusMultiplier", () => {
    // High-luminance pastels & brights preserve exact step9 on Button, Switch, Checkbox with dark onSolid
    for (const id of ["kickstarter", "wise", "klarna", "glossier", "polestar", "headspace"]) {
      const entry = CYCLE3_BRAND_BENCHMARKS.find((b) => b.id === id);
      assert.ok(entry !== undefined);
      const tokens = TokenCompilerController.compile(ConfigController.resolve(entry.config));
      const guard = new ContrastGuardModel("standard");
      const tags = parseOpenTags(renderCycle3MiniAppSsr(entry));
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
        `${entry.name} checked Switch track must preserve exact step9`,
      );
      assert.ok(
        oklchDistance(cbSurface?.styles.get("background-color") ?? "", expected) <= 0.02,
        `${entry.name} checked Checkbox indicator must preserve exact step9`,
      );
      assert.ok(
        ColorSpaceController.parseToOklch(tokens.light.ramps.brand.onSolid).l < 0.35,
        `${entry.name} high-luminance brand must select dark onSolid ink`,
      );
      assert.ok(
        guard.passes(tokens.light.ramps.brand.step11, tokens.light.canvas, "text"),
        `${entry.name} step11 must fall back to accessible contrast ink on light canvas`,
      );
    }

    // Exact step11 on active Tabs for accessible light & dark brands
    for (const id of [
      "booking-com",
      "patreon",
      "ghost",
      "obsidian",
      "vimeo",
      "trello",
      "canva",
      "letterboxd",
      "square",
      "framer",
    ]) {
      const entry = CYCLE3_BRAND_BENCHMARKS.find((b) => b.id === id);
      assert.ok(entry !== undefined);
      const tags = parseOpenTags(renderCycle3MiniAppSsr(entry));
      const activeTab = findTagByTestId(tags, "bench-tabs-tab-overview");
      assert.ok(
        oklchDistance(activeTab?.styles.get("color") ?? "", entry.target.brandHex) <= 0.02,
        `${entry.name} active Tab must preserve exact brand step11`,
      );
    }

    // Custom foregroundMuted renders verbatim on muted Text
    for (const id of ["proton", "glossier", "polestar", "letterboxd", "framer"]) {
      const entry = CYCLE3_BRAND_BENCHMARKS.find((b) => b.id === id);
      assert.ok(entry !== undefined);
      const tags = parseOpenTags(renderCycle3MiniAppSsr(entry));
      const mutedText = findTagByTestId(tags, "bench-text-muted");
      assert.ok(
        oklchDistance(mutedText?.styles.get("color") ?? "", entry.target.foregroundMutedHex) <=
          0.015,
        `${entry.name} muted Text must render exact foregroundMuted ${entry.target.foregroundMutedHex}`,
      );
    }

    // Borderless resting TextField (Canva, Headspace, Square)
    for (const id of ["canva", "headspace", "square"]) {
      const entry = CYCLE3_BRAND_BENCHMARKS.find((b) => b.id === id);
      assert.ok(entry !== undefined);
      const tags = parseOpenTags(renderCycle3MiniAppSsr(entry));
      const inputRoot = findTagByTestId(tags, "bench-input-root");
      const inputSurface =
        inputRoot !== undefined ? findNextSurfaceAfter(tags, inputRoot) : undefined;
      assert.ok(
        isInputFrameBorderless(inputSurface),
        `${entry.name} resting TextField must be borderless when defaults.input.borderless is true`,
      );
    }

    // Sharp Switch shape (Glossier, Polestar, Mubi)
    for (const id of ["glossier", "polestar", "mubi"]) {
      const entry = CYCLE3_BRAND_BENCHMARKS.find((b) => b.id === id);
      assert.ok(entry !== undefined);
      const tags = parseOpenTags(renderCycle3MiniAppSsr(entry));
      const swHost = findTagByTestId(tags, "bench-switch");
      const swTrack = swHost !== undefined ? findNextSurfaceAfter(tags, swHost) : undefined;
      const swThumb = swTrack !== undefined ? findSwitchThumbAfter(tags, swTrack) : undefined;
      assert.equal(parseCssPx(swTrack?.styles.get("border-radius")), 0);
      assert.equal(parseCssPx(swThumb?.styles.get("border-radius")), 0);
    }

    // Exact radiusMultiplier overrides (Kickstarter 2px, Webflow 4px, Ghost 6px, Headspace 20px xl)
    const webflow = CYCLE3_BRAND_BENCHMARKS.find((b) => b.id === "webflow");
    assert.ok(webflow !== undefined);
    const webflowResolved = ConfigController.resolve(webflow.config);
    assert.equal(webflowResolved.geometry.radiusMultiplier, 1);
    assert.equal(webflowResolved.geometry.radiusBase, 4);

    const ghost = CYCLE3_BRAND_BENCHMARKS.find((b) => b.id === "ghost");
    assert.ok(ghost !== undefined);
    const ghostResolved = ConfigController.resolve(ghost.config);
    assert.equal(ghostResolved.geometry.radiusMultiplier, 0.75);
    assert.equal(ghostResolved.geometry.radiusBase, 6);
  });

  await it("achieves >= 99/100 deterministic 10-criterion fidelity score and 0 active-scheme contrast failures for all 20 unseen Cycle 3 brands with ZERO library changes", (t) => {
    const evaluations = CYCLE3_BRAND_BENCHMARKS.map((brand) => scoreCycle3Brand(brand));

    for (const result of evaluations) {
      const s = result.scores;
      const noteSuffix = result.notes.length > 0 ? ` | notes=${result.notes.join("; ")}` : "";
      t.diagnostic(
        `#${String(result.index)} ${result.name}: ${String(s.total)}/100 [C1=${String(s.configAndContrast)} C2=${String(s.canvasAndSurface)} C3=${String(s.step9Preservation)} C4=${String(s.step11AndTabs)} C5=${String(s.inkAndMuted)} C6=${String(s.borderAndInput)} C7=${String(s.shapeAndRadius)} C8=${String(s.typographyAndCasing)} C9=${String(s.presetAndDepth)} C10=${String(s.uniformity)}] | step9=${result.brandStep9Actual} step11=${result.brandStep11Actual} muted=${result.mutedInkActual} | contrastFails=${String(result.activeContrastFailures)}${noteSuffix}`,
      );
    }

    const averageScore =
      evaluations.reduce((sum, item) => sum + item.scores.total, 0) / evaluations.length;
    t.diagnostic(`Cycle 3 20-Brand Mean Fidelity Score: ${averageScore.toFixed(2)}/100`);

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
      `Expected Cycle 3 20-brand mean >= 99, got ${averageScore.toFixed(2)}`,
    );
  });
});
