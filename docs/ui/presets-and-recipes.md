[Voloux Documentation Hub](../README.md) / [UI Library](./README.md) / Presets and Recipes

# Voloux Presets and Configuration Recipes

Voloux ships 16 built-in presets in `presetDefinitions` keyed by a single `preset` field. Each preset configures surface material, translucency, border geometry, elevation, motion pacing, press feedback, component emphasis, radius scaling, and typographic role mapping. Applications can use any preset verbatim or layer targeted axis overrides on top without duplicating unchanged defaults.

## Complete 16-Preset Specification Matrix

The matrix below enumerates every `VolouxPreset` literal and its exact baseline values resolved by `ConfigController.resolve`. Unlisted typography roles default to `sans`, except `quote`, which defaults to `serif` (`mono` in `terminal`); `borderRadiusCap` defaults to `9999` unless noted alongside `radiusMultiplier`.

| Preset            | Material       | Translucency (`opacity` / `blur`) | Border (`width` / `style` / `colorMode`) | Elevation (`model` / `shadowTint`) | Motion Profile | Press Effect     | Defaults (`button` / `input`) | Radius Multiplier | Typography Roles (`body` / `heading` / `ui`) | Target Use Case                                                       |
| ----------------- | -------------- | --------------------------------- | ---------------------------------------- | ---------------------------------- | -------------- | ---------------- | ----------------------------- | ----------------- | -------------------------------------------- | --------------------------------------------------------------------- |
| `flat`            | `matte`        | `1` / `0`                         | `1` / `solid` / `subtle`                 | `none` / `neutral`                 | `snappy`       | `tint`           | `solid` / `outline`           | `0.8`             | `sans` / `sans` / `sans`                     | High-density dashboards, data tables, and administration consoles     |
| `elevated`        | `paper`        | `1` / `0`                         | `1` / `hairline` / `subtle`              | `layered-shadow` / `neutral`       | `fluid`        | `tint`           | `solid` / `soft`              | `1`               | `sans` / `sans` / `sans`                     | General-purpose SaaS workspaces and multi-surface web apps            |
| `liquid-glass`    | `liquid-glass` | `0.42` / `28`                     | `1` / `gradient-rim` / `subtle`          | `ambient-glow` / `neutral`         | `fluid`        | `specular-shift` | `glass` / `glass`             | `1.4`             | `sans` / `sans` / `sans`                     | Spatial overlays, media shells, and translucent desktop panels        |
| `outlined`        | `matte`        | `1` / `0`                         | `1` / `solid` / `subtle`                 | `none` / `neutral`                 | `snappy`       | `tint`           | `outline` / `outline`         | `0.6`             | `sans` / `sans` / `sans`                     | Structural forms, documentation portals, and wireframe tools          |
| `soft`            | `paper`        | `1` / `0`                         | `0` / `solid` / `subtle`                 | `ambient-glow` / `neutral`         | `calm`         | `tint`           | `soft` / `soft`               | `1.6`             | `sans` / `display` / `sans`                  | Consumer mobile apps, wellness products, and warm onboarding          |
| `neumorphic`      | `matte`        | `1` / `0`                         | `0` / `solid` / `subtle`                 | `neumorphic-dual` / `neutral`      | `calm`         | `indent`         | `soft` / `soft`               | `1.5`             | `sans` / `sans` / `sans`                     | Smart-home controllers, audio panels, and extruded tactile decks      |
| `brutalist`       | `matte`        | `1` / `0`                         | `2` / `solid` / `foreground`             | `hard-offset` / `foreground`       | `snappy`       | `indent`         | `solid` / `outline`           | `0` (cap `0`)     | `sans` / `display` / `sans`                  | Architectural portfolios, stark microsites, and zero-radius tools     |
| `high-contrast`   | `matte`        | `1` / `0`                         | `2` / `solid` / `foreground`             | `none` / `neutral`                 | `snappy`       | `tint`           | `solid` / `outline`           | `0.5`             | `sans` / `sans` / `sans`                     | WCAG AAA accessibility modes, public portals, and low-vision UIs      |
| `claymorphic`     | `clay`         | `1` / `0`                         | `1` / `inner-glow` / `subtle`            | `clay-puff` / `neutral`            | `playful`      | `ripple`         | `solid` / `soft`              | `1.8`             | `sans` / `display` / `sans`                  | Playful consumer apps, learning platforms, and 3D-inspired surfaces   |
| `neo-brutalist`   | `matte`        | `1` / `0`                         | `2.5` / `solid` / `foreground`           | `hard-offset` / `tone`             | `playful`      | `indent`         | `solid` / `outline`           | `0.8`             | `sans` / `display` / `sans`                  | Bold creator platforms, high-chroma storefronts, and expressive tools |
| `bento`           | `matte`        | `1` / `0`                         | `1` / `top-highlight` / `subtle`         | `layered-shadow` / `neutral`       | `snappy`       | `tint`           | `solid` / `soft`              | `1.8`             | `sans` / `sans` / `sans`                     | Modular grid dashboards, telemetry cards, and launch overviews        |
| `frosted-acrylic` | `frosted`      | `0.64` / `20`                     | `1` / `inner-glow` / `subtle`            | `layered-shadow` / `neutral`       | `calm`         | `tint`           | `glass` / `glass`             | `1.1`             | `sans` / `sans` / `sans`                     | Translucent desktop sidebars, command palettes, and acrylic panes     |
| `skeuomorphic`    | `metallic`     | `1` / `0`                         | `1` / `bevel` / `subtle`                 | `bevel-tactile` / `neutral`        | `snappy`       | `indent`         | `solid` / `outline`           | `0.85`            | `sans` / `sans` / `sans`                     | Digital audio workstations, hardware emulators, and control decks     |
| `cyber-neon`      | `matte`        | `1` / `0`                         | `1.5` / `neon-edge` / `subtle`           | `neon-glow` / `neutral`            | `snappy`       | `specular-shift` | `outline` / `outline`         | `0.45`            | `sans` / `display` / `mono`                  | Gaming overlays, dark-first esports dashboards, and glowing HUDs      |
| `editorial`       | `paper`        | `1` / `0`                         | `1` / `solid` / `subtle`                 | `none` / `neutral`                 | `calm`         | `tint`           | `solid` / `outline`           | `0.25`            | `serif` / `serif` / `sans`                   | Long-form journalism, digital magazines, and print-inspired readers   |
| `terminal`        | `crt-matte`    | `1` / `0`                         | `1` / `solid` / `subtle`                 | `none` / `neutral`                 | `snappy`       | `tint`           | `outline` / `outline`         | `0.15` (cap `3`)  | `mono` / `mono` / `mono`                     | Developer CLIs, observability log viewers, and operations consoles    |

_Source: `packages/ui/src/config/constants/preset_definitions.ts` and `packages/ui/src/config/controllers/config_controller.ts`._

## Validated Configuration Recipes

Each JSON recipe below satisfies `ConfigController.validate()` with `ok: true` and zero validation issues. Copy any JSON recipe directly into `voloux.config.json`, or use Recipe 11 inside React or React Native trees to scope partial overrides.

### Recipe 1: Minimal Enterprise SaaS

This baseline configuration declares only the five required root keys using the `elevated` preset. It yields layered paper shadows, `fluid` motion, `solid` primary buttons, `soft` inputs, and a `10px` effective base radius.

```json
{
  "$schema": "https://voloux.dev/schemas/config-v1.json",
  "version": "1.0",
  "preset": "elevated",
  "palette": { "brand": "#2563EB", "neutral": "#64748B" },
  "typography": { "fontFamily": { "sans": ["Inter", "system-ui", "sans-serif"] }, "baseSize": 16 },
  "geometry": { "spacingUnit": 4, "radiusBase": 10 }
}
```

### Recipe 2: Spatial Liquid Glass

This configuration pairs the `liquid-glass` preset with explicit pointer-reactive refraction optics and `apca-strict` contrast enforcement so translucent foreground text remains legible over dynamic backdrops.

```json
{
  "$schema": "https://voloux.dev/schemas/config-v1.json",
  "version": "1.0",
  "preset": "liquid-glass",
  "palette": { "brand": "#0EA5E9", "neutral": "#475569" },
  "typography": {
    "fontFamily": { "sans": ["SF Pro Text", "Inter", "system-ui", "sans-serif"] },
    "baseSize": 15
  },
  "geometry": { "spacingUnit": 4, "radiusBase": 12 },
  "color": {
    "scheme": "system",
    "contrast": "apca-strict",
    "darkModel": "glass-luminance",
    "chromaScale": 1.05
  },
  "surface": {
    "material": "liquid-glass",
    "translucency": { "opacity": 0.44, "blur": 32, "saturation": 1.9, "tintStrength": 0.14 },
    "refraction": {
      "specularIntensity": 0.78,
      "fresnelEdge": 1.25,
      "lightAngle": "pointer-reactive"
    }
  }
}
```

### Recipe 3: Dense Data and Trading Workbench

This configuration targets multi-pane financial and telemetry workbenches by combining `flat` surfaces, `compact` density, tabular numerals, grid-snapped resizing, and high-precision numeric scrubbing.

```json
{
  "$schema": "https://voloux.dev/schemas/config-v1.json",
  "version": "1.0",
  "preset": "flat",
  "palette": { "brand": "#10B981", "neutral": "#52525B" },
  "typography": { "fontFamily": { "sans": ["Inter", "system-ui", "sans-serif"] }, "baseSize": 13 },
  "geometry": { "spacingUnit": 4, "radiusBase": 6 },
  "color": {
    "scheme": "dark",
    "semantic": { "success": "#22C55E", "danger": "#EF4444", "warning": "#F59E0B" }
  },
  "typographyScale": {
    "fontFamily": { "mono": ["JetBrains Mono", "ui-monospace", "monospace"] },
    "tabularNumerals": true,
    "scaleRatio": 1.15
  },
  "geometryScale": { "density": "compact", "controlHeightRatio": 0.88, "borderRadiusCap": 6 },
  "interaction": {
    "resizing": {
      "enabled": true,
      "handleHitWidthPx": 8,
      "snapToGridPx": 4,
      "doubleClickReset": true,
      "showDimensionHud": true
    },
    "scrubbing": {
      "enabled": true,
      "sensitivity": 0.75,
      "fineMultiplier": 0.05,
      "coarseMultiplier": 20,
      "holdRepeatDelayMs": 250,
      "holdRepeatIntervalMs": 50
    }
  }
}
```

### Recipe 4: Accessible High-Contrast Mode

This configuration enforces strict visual separation, zero-latency reduced motion, persistent double focus rings, and a `48px` minimum touch target floor.

```json
{
  "$schema": "https://voloux.dev/schemas/config-v1.json",
  "version": "1.0",
  "preset": "high-contrast",
  "palette": { "brand": "#0050D8", "neutral": "#111111" },
  "typography": {
    "fontFamily": { "sans": ["Atkinson Hyperlegible", "system-ui", "sans-serif"] },
    "baseSize": 18
  },
  "geometry": { "spacingUnit": 4, "radiusBase": 4 },
  "color": { "scheme": "system", "contrast": "high", "darkModel": "hairline" },
  "geometryScale": { "density": "spacious", "touchTargetMin": 48 },
  "motion": { "profile": "instant", "reducedMotion": "instant", "layoutTransitions": false },
  "interaction": {
    "focusRing": { "width": 3, "offset": 2, "style": "double", "visibility": "always" }
  }
}
```

### Recipe 5: Mobile-First Gesture Application

This configuration tunes touch thresholds, long-press drag activation, crisp haptics, and native sheet presentation for iOS and Android targets built on the `soft` preset.

```json
{
  "$schema": "https://voloux.dev/schemas/config-v1.json",
  "version": "1.0",
  "preset": "soft",
  "palette": { "brand": "#7C3AED", "neutral": "#64748B" },
  "typography": {
    "fontFamily": { "sans": ["Plus Jakarta Sans", "system-ui", "sans-serif"] },
    "baseSize": 16
  },
  "geometry": { "spacingUnit": 4, "radiusBase": 12 },
  "geometryScale": { "density": "comfortable", "touchTargetMin": 44, "concentricRadius": true },
  "interaction": {
    "haptics": "crisp",
    "gestures": {
      "enabled": true,
      "swipeThresholdPx": 36,
      "swipeVelocityPxPerSec": 450,
      "longPressDelayMs": 380,
      "doubleTapWindowMs": 280,
      "pinchZoom": true,
      "rubberBand": true,
      "pullToRefresh": true
    },
    "dragAndDrop": {
      "enabled": true,
      "activationDistancePx": 8,
      "touchLongPressToDrag": true,
      "dropPreviewStyle": "slot",
      "autoScrollEdgePx": 64
    }
  },
  "layout": { "safeArea": "auto", "adaptivePresentation": "native-style" }
}
```

### Recipe 6: Editorial Publication

This configuration activates the `editorial` preset—mapping `body` and `heading` roles to `serif` and `ui` controls to `sans`—with a custom serif font stack and generous line height for long-form reading.

```json
{
  "$schema": "https://voloux.dev/schemas/config-v1.json",
  "version": "1.0",
  "preset": "editorial",
  "palette": { "brand": "#9A3412", "neutral": "#57534E" },
  "typography": { "fontFamily": { "sans": ["Inter", "system-ui", "sans-serif"] }, "baseSize": 18 },
  "geometry": { "spacingUnit": 4, "radiusBase": 4 },
  "typographyScale": {
    "fontFamily": { "serif": ["Newsreader", "Iowan Old Style", "Georgia", "serif"] },
    "scaleRatio": 1.25,
    "lineHeightScale": 1.6,
    "opticalSizing": true
  },
  "defaults": { "toast": { "position": "top-center" } }
}
```

### Recipe 7: Developer Console

This configuration uses the `terminal` preset—assigning `mono` to every font role while capping corner radii at `3px`—for log viewers, query editors, and infrastructure consoles.

```json
{
  "$schema": "https://voloux.dev/schemas/config-v1.json",
  "version": "1.0",
  "preset": "terminal",
  "palette": { "brand": "#22C55E", "neutral": "#71717A" },
  "typography": { "fontFamily": { "sans": ["Inter", "system-ui", "sans-serif"] }, "baseSize": 14 },
  "geometry": { "spacingUnit": 4, "radiusBase": 4 },
  "color": { "scheme": "dark", "canvas": { "dark": "#09090B" } },
  "typographyScale": {
    "fontFamily": { "mono": ["JetBrains Mono", "Geist Mono", "ui-monospace", "monospace"] },
    "tabularNumerals": true
  },
  "layout": { "scrollbar": "overlay-thin" }
}
```

### Recipe 8: Monochrome Dark and Light Inverter

This high-contrast monochrome configuration uses scheme-specific `color.brand`, `color.canvas`, `color.surface`, `color.surfaceRecessed`, `color.foreground`, and `color.border` pairs with `preserveBrandSeed: true` and `chromaScale: 0`. In dark mode, anchoring the neutral ramp to `#000000` prevents elevated surfaces from washing out while tight heading tracking and `outline` cards maintain stark hairline separation.

```json
{
  "$schema": "https://voloux.dev/schemas/config-v1.json",
  "version": "1.0",
  "preset": "flat",
  "palette": { "brand": "#000000", "neutral": "#666666" },
  "typography": {
    "fontFamily": { "sans": ["Geist", "Inter", "system-ui", "sans-serif"] },
    "baseSize": 15
  },
  "geometry": { "spacingUnit": 4, "radiusBase": 8 },
  "color": {
    "scheme": "system",
    "darkModel": "hairline",
    "chromaScale": 0,
    "preserveBrandSeed": true,
    "canvas": { "light": "#FFFFFF", "dark": "#000000" },
    "brand": { "light": "#000000", "dark": "#FFFFFF" },
    "surface": { "light": "#FAFAFA", "dark": "#0A0A0A" },
    "surfaceRecessed": { "light": "#F5F5F5", "dark": "#050505" },
    "foreground": { "light": "#171717", "dark": "#EDEDED" },
    "border": { "light": "#E5E5E5", "dark": "#262626" }
  },
  "surface": {
    "border": { "width": 1, "style": "hairline", "opacity": 1, "colorMode": "subtle" },
    "elevation": { "model": "none", "intensity": 0, "offsetScale": 1, "shadowTint": "neutral" }
  },
  "typographyScale": {
    "fontFamily": { "mono": ["Geist Mono", "ui-monospace", "monospace"] },
    "headingLetterSpacing": -0.04,
    "headingTransform": "none",
    "uiTransform": "none"
  },
  "defaults": {
    "button": {
      "emphasis": "solid",
      "shape": "rounded",
      "fontWeight": "medium",
      "textTransform": "none"
    },
    "input": { "emphasis": "outline", "shape": "rounded" },
    "card": { "emphasis": "outline", "tier": "base" },
    "badge": { "emphasis": "outline", "shape": "pill" },
    "tabs": { "variant": "underline" },
    "avatar": { "shape": "circle" }
  }
}
```

### Recipe 9: Borderless Dark Media Player

This dark-first media configuration locks `color.scheme` to `"dark"`, preserves an exact green brand fill with `preserveBrandSeed: true`, and removes surface borders in favor of tonal surface stepping (`#121212` canvas, `#181818` raised cards, `#0B0B0B` recessed wells). Pill controls across buttons, inputs, badges, and tabs unify media navigation.

```json
{
  "$schema": "https://voloux.dev/schemas/config-v1.json",
  "version": "1.0",
  "preset": "flat",
  "palette": { "brand": "#1DB954", "neutral": "#535353" },
  "typography": {
    "fontFamily": { "sans": ["Circular Std", "Inter", "system-ui", "sans-serif"] },
    "baseSize": 15
  },
  "geometry": { "spacingUnit": 4, "radiusBase": 10 },
  "color": {
    "scheme": "dark",
    "darkModel": "tonal-lift",
    "preserveBrandSeed": true,
    "canvas": { "dark": "#121212" },
    "surface": { "dark": "#181818" },
    "surfaceRecessed": { "dark": "#0B0B0B" },
    "foreground": { "dark": "#FFFFFF" }
  },
  "surface": {
    "border": { "width": 0, "opacity": 0, "colorMode": "subtle" },
    "elevation": { "model": "none", "intensity": 0, "offsetScale": 1, "shadowTint": "neutral" }
  },
  "typographyScale": {
    "fontFamily": { "display": ["Plus Jakarta Sans", "Inter", "sans-serif"] },
    "roles": { "body": "sans", "heading": "display", "ui": "sans" },
    "headingLetterSpacing": -0.025
  },
  "defaults": {
    "button": {
      "emphasis": "solid",
      "shape": "pill",
      "fontWeight": "bold",
      "textTransform": "none"
    },
    "input": { "emphasis": "soft", "shape": "pill" },
    "card": { "emphasis": "soft", "tier": "raised" },
    "badge": { "emphasis": "soft", "shape": "pill" },
    "tabs": { "variant": "pill" },
    "avatar": { "shape": "circle" }
  }
}
```

### Recipe 10: Tactile 3D Bottom-Lip Learning App

This tactile interactive configuration combines thick `"strong"` borders with the `"bottom-lip"` elevation model so raised controls project a crisp 3D vertical edge that depresses to `0px` on press. Bold uppercase button and UI labels pair with playful spring physics and segmented tab controls.

```json
{
  "$schema": "https://voloux.dev/schemas/config-v1.json",
  "version": "1.0",
  "preset": "elevated",
  "palette": { "brand": "#58CC02", "neutral": "#777777" },
  "typography": {
    "fontFamily": { "sans": ["Nunito", "ui-rounded", "system-ui", "sans-serif"] },
    "baseSize": 16
  },
  "geometry": { "spacingUnit": 4, "radiusBase": 14 },
  "color": {
    "scheme": "light",
    "preserveBrandSeed": true,
    "canvas": { "light": "#FFFFFF" },
    "border": { "light": "#E5E5E5" }
  },
  "surface": {
    "material": "matte",
    "border": { "width": 2, "style": "solid", "opacity": 1, "colorMode": "strong" },
    "elevation": { "model": "bottom-lip", "intensity": 1, "offsetScale": 1, "shadowTint": "tone" }
  },
  "typographyScale": {
    "fontFamily": { "display": ["Nunito", "ui-rounded", "sans-serif"] },
    "roles": { "body": "sans", "heading": "display", "ui": "sans" },
    "headingTransform": "none",
    "uiTransform": "uppercase"
  },
  "motion": { "profile": "playful" },
  "defaults": {
    "button": {
      "emphasis": "solid",
      "shape": "rounded",
      "fontWeight": "bold",
      "textTransform": "uppercase"
    },
    "input": { "emphasis": "outline", "shape": "rounded" },
    "card": { "emphasis": "outline", "tier": "raised" },
    "badge": { "emphasis": "solid", "shape": "rounded" },
    "tabs": { "variant": "segmented" },
    "avatar": { "shape": "rounded" }
  }
}
```

### Recipe 11: Scoped Dark or Brand Island

Nested `<VolouxProvider>` components accept a `PartialVolouxConfig` that deep-merges over the ancestor provider without repeating required root fields. Switching `preset` inside a nested provider automatically resets unmodified parent preset tokens so the inner island renders cleanly.

```tsx
import { VolouxProvider } from "@voloux/ui/surface";

import type { ReactElement } from "react";

import type { PartialVolouxConfig } from "@voloux/ui/config";

const darkBrandIsland: PartialVolouxConfig = {
  preset: "cyber-neon",
  palette: { brand: "#EC4899" },
  color: { scheme: "dark" },
  geometryScale: { density: "compact" },
};

export function PromoIsland({ children }: { readonly children: ReactElement }): ReactElement {
  return (
    <VolouxProvider config={darkBrandIsland} scheme="dark">
      {children}
    </VolouxProvider>
  );
}
```
