# Voloux Presets and Configuration Recipes

Voloux ships 16 built-in presets in `presetDefinitions` keyed by a single `preset` field. Each preset configures surface material, translucency, border geometry, elevation, motion pacing, press feedback, component emphasis, radius scaling, and typographic role mapping. Applications MAY use any preset verbatim or layer targeted axis overrides on top without duplicating unchanged defaults.

## Complete 16-Preset Specification Matrix

The matrix below enumerates every `VolouxPreset` literal and its exact baseline values resolved by `resolveConfig`. Unlisted typography roles default to `sans`; `borderRadiusCap` defaults to `9999` unless noted alongside `radiusMultiplier`.

| Preset            | Material       | Translucency (`opacity` / `blur`) | Border (`width` / `style`) | Elevation Model   | Motion Profile | Press Effect     | Defaults (`button` / `input`) | Radius Multiplier | Typography Roles (`body` / `heading` / `ui`) | Target Use Case                                                       |
| ----------------- | -------------- | --------------------------------- | -------------------------- | ----------------- | -------------- | ---------------- | ----------------------------- | ----------------- | -------------------------------------------- | --------------------------------------------------------------------- |
| `flat`            | `matte`        | `1` / `0`                         | `1` / `solid`              | `none`            | `snappy`       | `tint`           | `solid` / `outline`           | `0.8`             | `sans` / `sans` / `sans`                     | High-density dashboards, data tables, and administration consoles     |
| `elevated`        | `paper`        | `1` / `0`                         | `1` / `hairline`           | `layered-shadow`  | `fluid`        | `tint`           | `solid` / `soft`              | `1`               | `sans` / `sans` / `sans`                     | General-purpose SaaS workspaces and multi-surface web apps            |
| `liquid-glass`    | `liquid-glass` | `0.42` / `28`                     | `1` / `gradient-rim`       | `ambient-glow`    | `fluid`        | `specular-shift` | `glass` / `glass`             | `1.4`             | `sans` / `sans` / `sans`                     | Spatial overlays, media shells, and translucent desktop panels        |
| `outlined`        | `matte`        | `1` / `0`                         | `1` / `solid`              | `none`            | `snappy`       | `tint`           | `outline` / `outline`         | `0.6`             | `sans` / `sans` / `sans`                     | Structural forms, documentation portals, and wireframe tools          |
| `soft`            | `paper`        | `1` / `0`                         | `0` / `none`               | `ambient-glow`    | `calm`         | `tint`           | `soft` / `soft`               | `1.6`             | `sans` / `display` / `sans`                  | Consumer mobile apps, wellness products, and warm onboarding          |
| `neumorphic`      | `matte`        | `1` / `0`                         | `0` / `none`               | `neumorphic-dual` | `calm`         | `indent`         | `soft` / `soft`               | `1.5`             | `sans` / `sans` / `sans`                     | Smart-home controllers, audio panels, and extruded tactile decks      |
| `brutalist`       | `matte`        | `1` / `0`                         | `2` / `solid`              | `hard-offset`     | `snappy`       | `indent`         | `solid` / `outline`           | `0` (cap `0`)     | `sans` / `display` / `sans`                  | Architectural portfolios, stark microsites, and zero-radius tools     |
| `high-contrast`   | `matte`        | `1` / `0`                         | `2` / `solid`              | `none`            | `snappy`       | `tint`           | `solid` / `outline`           | `0.5`             | `sans` / `sans` / `sans`                     | WCAG AAA accessibility modes, public portals, and low-vision UIs      |
| `claymorphic`     | `clay`         | `1` / `0`                         | `1` / `inner-glow`         | `clay-puff`       | `playful`      | `ripple`         | `solid` / `soft`              | `1.8`             | `sans` / `display` / `sans`                  | Playful consumer apps, learning platforms, and 3D-inspired surfaces   |
| `neo-brutalist`   | `matte`        | `1` / `0`                         | `2.5` / `solid`            | `hard-offset`     | `playful`      | `indent`         | `solid` / `outline`           | `0.8`             | `sans` / `display` / `sans`                  | Bold creator platforms, high-chroma storefronts, and expressive tools |
| `bento`           | `matte`        | `1` / `0`                         | `1` / `top-highlight`      | `layered-shadow`  | `snappy`       | `tint`           | `solid` / `soft`              | `1.8`             | `sans` / `sans` / `sans`                     | Modular grid dashboards, telemetry cards, and launch overviews        |
| `frosted-acrylic` | `frosted`      | `0.64` / `20`                     | `1` / `inner-glow`         | `layered-shadow`  | `calm`         | `tint`           | `glass` / `glass`             | `1.1`             | `sans` / `sans` / `sans`                     | Translucent desktop sidebars, command palettes, and acrylic panes     |
| `skeuomorphic`    | `metallic`     | `1` / `0`                         | `1` / `bevel`              | `bevel-tactile`   | `snappy`       | `indent`         | `solid` / `outline`           | `0.85`            | `sans` / `sans` / `sans`                     | Digital audio workstations, hardware emulators, and control decks     |
| `cyber-neon`      | `matte`        | `1` / `0`                         | `1.5` / `neon-edge`        | `neon-glow`       | `snappy`       | `specular-shift` | `outline` / `outline`         | `0.45`            | `sans` / `display` / `mono`                  | Gaming overlays, dark-first esports dashboards, and glowing HUDs      |
| `editorial`       | `paper`        | `1` / `0`                         | `1` / `solid`              | `none`            | `calm`         | `tint`           | `solid` / `outline`           | `0.25`            | `serif` / `serif` / `sans`                   | Long-form journalism, digital magazines, and print-inspired readers   |
| `terminal`        | `crt-matte`    | `1` / `0`                         | `1` / `solid`              | `none`            | `snappy`       | `tint`           | `outline` / `outline`         | `0.15` (cap `3`)  | `mono` / `mono` / `mono`                     | Developer CLIs, observability log viewers, and operations consoles    |

_Source: `packages/ui/src/config/constants/preset-definitions.ts` and `packages/ui/src/config/utils/resolve-config.ts`._

## Validated Configuration Recipes

Each JSON recipe below satisfies `validateConfig()` with `ok: true` and zero validation issues. Copy any JSON recipe directly into `voloux.config.json`, or use Recipe 8 inside React or React Native trees to scope partial overrides.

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
      "index": 1.48,
      "specularIntensity": 0.78,
      "fresnelEdge": 0.88,
      "chromaticAberration": 0.16,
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
    "haptics": { "enabled": true, "intensity": "crisp" },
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

This configuration uses the `terminal` preset—assigning `mono` to `body`, `heading`, and `ui` roles while capping corner radii at `3px`—for log viewers, query editors, and infrastructure consoles.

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

### Recipe 8: Scoped Dark or Brand Island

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
