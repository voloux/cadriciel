# Voloux Configuration Reference

Voloux compiles a single declarative `voloux.config.json` document into a complete `ResolvedVolouxConfig` object that governs color, surface optics, typography, geometry, motion, interaction, layout, icons, and component defaults across web and React Native targets. Every runtime token, CSS variable, and native style object derives deterministically from this configuration contract.

## Scope and Schema Contract

A valid Voloux configuration document MUST be a JSON object with `version` set to `"1.0"`. The root object accepts exactly 15 properties: five required root keys and 10 optional root keys.

- **Required root keys:** `version`, `preset`, `palette`, `typography`, and `geometry`.
- **Optional root keys:** `$schema`, `color`, `surface`, `typographyScale`, `geometryScale`, `motion`, `interaction`, `layout`, `icons`, and `defaults`.

`validateConfig` enforces strict root-key allowlisting. Any root property outside those 15 keys fails validation with `Unknown configuration property "<key>".` at JSON Pointer path `/<key>`.

Every `ColorInput` field MUST pass `isValidColorInput`, which accepts trimmed CSS color strings in four formats: hexadecimal (`#RGB`, `#RGBA`, `#RRGGBB`, `#RRGGBBAA`), `rgb()` or `rgba()`, `hsl()` or `hsla()`, and `oklch()`. `isValidColorInput` rejects named CSS colors and unquoted tokens.

## Precedence and Merge Semantics

Voloux resolves configuration in four deterministic layers from lowest to highest precedence:

1. **Preset defaults:** Values defined in `presetDefinitions[preset]` for the active `VolouxPreset`.
2. **Base configuration:** Explicit values provided in the root `VolouxConfig` object passed to `resolveConfig(config, override?)`.
3. **Partial override:** Explicit values provided in `override` (`PartialVolouxConfig`), merged recursively per optional axis via `deepMerge`. Plain objects merge key by key; primitives, arrays, and non-plain objects replace prior values; `deepMerge` ignores `undefined` fields.
4. **Component props:** Per-instance props supplied directly to rendered components at call sites.

### Axis-Specific Resolution Rules

Four derived properties follow specialized resolution rules inside `resolveConfig`:

- **Effective base radius:** `geometry.radiusBase` resolves to `0` whenever `preset.radiusMultiplier === 0` (as in `brutalist`); otherwise it resolves to `Math.round((override?.geometry?.radiusBase ?? config.geometry.radiusBase) * preset.radiusMultiplier)`.
- **Border radius cap:** `geometry.borderRadiusCap` resolves in order as `geometryScale.borderRadiusCap ?? preset.borderRadiusCap ?? 9999`.
- **Typography roles:** `typography.roles` (`body`, `heading`, `ui`) derives exclusively from `preset.typography` (`bodyRole ?? "sans"`, `headingRole ?? "sans"`, `uiRole ?? "sans"`). Consumers cannot override role assignments directly through `VolouxConfig`.
- **Sans font fallback and motion profiles:** If `typography.fontFamily.sans` is empty after override resolution, `resolveConfig` falls back to `preset.typography?.defaultFontStacks?.sans ?? ["system-ui", "sans-serif"]`. Similarly, `motion.profile` resolves to `motionAxis.profile ?? preset.motionProfile`, and every omitted `durationScale`, `springs.*`, or `easing.*` property inherits from `defaultMotionProfiles[motionProfile]`.

### Nested Provider Resolution

`<VolouxProvider>` delegates configuration merging to `resolveProviderConfig(input, parentConfig)`. Calling `<VolouxProvider>` without a `config` prop inherits `parentConfig`, or falls back at the root to the built-in `elevated` default (`palette: { brand: "#2563EB", neutral: "#64748B" }`, `typography: { fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] }, baseSize: 16 }`, `geometry: { spacingUnit: 4, radiusBase: 10 }`). Passing a full `VolouxConfig` (identified by the presence of `version`) replaces the subtree configuration completely.

Passing a `PartialVolouxConfig` merges over the parent provider. When the partial override specifies a different `preset` than `parentConfig.preset`, `toPresetSwitchBaseConfig` strips unmodified parent preset defaults. Specifically, it resets surface, motion, press, hover, focus ring, button/input/sheet defaults, and unchanged preset typography, icon, color, and `borderRadiusCap` values. It also recovers the unscaled `radiusBase` so the new preset applies cleanly without leaking stale parent tokens.

## Required Root Axes

Every `voloux.config.json` document MUST declare all five required root axes listed below.

| Property Path                | Type / Allowed Values                                                                                                                                                                                                                                                               | Validated Range                           | Default  | Effect                                                                              |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | -------- | ----------------------------------------------------------------------------------- |
| `version`                    | `"1.0"`                                                                                                                                                                                                                                                                             | Exact literal `"1.0"`                     | Required | Locks schema compatibility to configuration contract v1.0                           |
| `preset`                     | `VolouxPreset` (16 literals: `"flat"`, `"elevated"`, `"liquid-glass"`, `"outlined"`, `"soft"`, `"neumorphic"`, `"brutalist"`, `"high-contrast"`, `"claymorphic"`, `"neo-brutalist"`, `"bento"`, `"frosted-acrylic"`, `"skeuomorphic"`, `"cyber-neon"`, `"editorial"`, `"terminal"`) | Member of `validPresets`                  | Required | Selects baseline surface, color, motion, interaction, radius, and typography preset |
| `palette.brand`              | `ColorInput` (`string`)                                                                                                                                                                                                                                                             | Valid hex, `rgb()`, `hsl()`, or `oklch()` | Required | Seeds primary brand OKLCH tonal ramp and interactive accent tokens                  |
| `palette.neutral`            | `ColorInput` (`string`)                                                                                                                                                                                                                                                             | Valid hex, `rgb()`, `hsl()`, or `oklch()` | Required | Seeds neutral surface, border, and foreground tonal ramps                           |
| `typography.fontFamily.sans` | `readonly string[]`                                                                                                                                                                                                                                                                 | Non-empty array of non-empty strings      | Required | Sets primary sans-serif font stack and default fallback for `display`               |
| `typography.baseSize`        | `number`                                                                                                                                                                                                                                                                            | `10`–`32` (px)                            | Required | Sets root body font size in pixels for the modular type scale                       |
| `geometry.spacingUnit`       | `number`                                                                                                                                                                                                                                                                            | `2`–`16` (px)                             | Required | Sets atomic spacing grid multiplier in pixels                                       |
| `geometry.radiusBase`        | `number`                                                                                                                                                                                                                                                                            | `0`–`9999` (px)                           | Required | Sets unscaled corner radius multiplied by `preset.radiusMultiplier`                 |

_Source: `packages/ui/src/config/types/voloux-config.ts`, `packages/ui/src/config/utils/validate-config.ts`, and `packages/ui/src/config/utils/resolve-config.ts`._

## Schema and Color Axis

The optional `$schema` key enables editor autocomplete, while the `color` axis controls scheme selection, contrast enforcement, dark-mode elevation strategy, chroma scaling, semantic overrides, and canvas backgrounds.

| Property Path              | Type / Allowed Values                                         | Validated Range    | Default                    | Effect                                                              |
| -------------------------- | ------------------------------------------------------------- | ------------------ | -------------------------- | ------------------------------------------------------------------- |
| `$schema`                  | `string`                                                      | Any string         | `undefined`                | Associates the file with a JSON Schema URI for IDE validation       |
| `color.scheme`             | `"system" \| "light" \| "dark"`                               | TypeScript union   | `"system"`                 | Selects active color scheme or follows host OS preference           |
| `color.contrast`           | `"standard" \| "high" \| "apca-strict"`                       | TypeScript union   | `preset.color.contrast`    | Controls foreground/background contrast target and APCA enforcement |
| `color.darkModel`          | `"tonal-lift" \| "hairline" \| "shadow" \| "glass-luminance"` | TypeScript union   | `preset.color.darkModel`   | Defines how elevated surfaces separate from dark canvases           |
| `color.chromaScale`        | `number`                                                      | `0`–`1.5`          | `preset.color.chromaScale` | Multiplies OKLCH chroma across generated tonal palettes             |
| `color.semantic.secondary` | `ColorInput` (`string`)                                       | Valid color string | `undefined`                | Overrides derived secondary semantic seed color                     |
| `color.semantic.accent`    | `ColorInput` (`string`)                                       | Valid color string | `undefined`                | Overrides derived accent semantic seed color                        |
| `color.semantic.success`   | `ColorInput` (`string`)                                       | Valid color string | `undefined`                | Overrides derived success status seed color                         |
| `color.semantic.warning`   | `ColorInput` (`string`)                                       | Valid color string | `undefined`                | Overrides derived warning status seed color                         |
| `color.semantic.danger`    | `ColorInput` (`string`)                                       | Valid color string | `undefined`                | Overrides derived danger status seed color                          |
| `color.semantic.info`      | `ColorInput` (`string`)                                       | Valid color string | `undefined`                | Overrides derived informational status seed color                   |
| `color.canvas.light`       | `ColorInput` (`string`)                                       | Valid color string | `undefined`                | Overrides light-mode page canvas background color                   |
| `color.canvas.dark`        | `ColorInput` (`string`)                                       | Valid color string | `undefined`                | Overrides dark-mode page canvas background color                    |

_Source: `packages/ui/src/config/types/color-axis-config.ts`, `packages/ui/src/config/utils/validate-config.ts`, and `packages/ui/src/config/utils/resolve-config.ts`._

## Surface Axis

The `surface` axis governs physical material rendering, backdrop translucency, optical refraction, border geometry, elevation shadow models, and surface grain. Every property defaults to the active preset definition in `presetDefinitions[preset].surface`.

| Property Path                            | Type / Allowed Values                                                                                                                 | Validated Range                     | Default                                         | Effect                                                         |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | ----------------------------------------------- | -------------------------------------------------------------- |
| `surface.material`                       | `"matte" \| "frosted" \| "liquid-glass" \| "metallic" \| "paper" \| "clay" \| "crt-matte"`                                            | Member of `VALID_SURFACE_MATERIALS` | `preset.surface.material`                       | Selects primary surface shader and material treatment          |
| `surface.translucency.opacity`           | `number`                                                                                                                              | `0`–`1`                             | `preset.surface.translucency.opacity`           | Sets surface fill alpha (`1` is opaque)                        |
| `surface.translucency.blur`              | `number`                                                                                                                              | `0`–`80` (px)                       | `preset.surface.translucency.blur`              | Sets backdrop blur radius in pixels                            |
| `surface.translucency.saturation`        | `number`                                                                                                                              | Unbounded finite number             | `preset.surface.translucency.saturation`        | Sets backdrop color saturation multiplier                      |
| `surface.translucency.tintStrength`      | `number`                                                                                                                              | Unbounded finite number             | `preset.surface.translucency.tintStrength`      | Controls brand or surface tint blend over translucent layers   |
| `surface.refraction.index`               | `number`                                                                                                                              | Unbounded finite number             | `preset.surface.refraction.index`               | Sets index of refraction for glass and specular materials      |
| `surface.refraction.specularIntensity`   | `number`                                                                                                                              | Unbounded finite number             | `preset.surface.refraction.specularIntensity`   | Controls peak specular highlight brightness                    |
| `surface.refraction.fresnelEdge`         | `number`                                                                                                                              | Unbounded finite number             | `preset.surface.refraction.fresnelEdge`         | Controls grazing-angle Fresnel rim reflectance                 |
| `surface.refraction.chromaticAberration` | `number`                                                                                                                              | Unbounded finite number             | `preset.surface.refraction.chromaticAberration` | Controls RGB channel dispersion along glass edges              |
| `surface.refraction.lightAngle`          | `number \| "pointer-reactive" \| "gyro-reactive"`                                                                                     | Degrees or reactive mode            | `preset.surface.refraction.lightAngle`          | Sets fixed light azimuth in degrees or dynamic sensor tracking |
| `surface.border.width`                   | `number`                                                                                                                              | Unbounded finite number             | `preset.surface.border.width`                   | Sets default container border stroke width in pixels           |
| `surface.border.style`                   | `"solid" \| "hairline" \| "inner-glow" \| "gradient-rim" \| "top-highlight" \| "neon-edge" \| "bevel" \| "none"`                      | Member of `VALID_BORDER_STYLES`     | `preset.surface.border.style`                   | Selects border rendering treatment                             |
| `surface.border.opacity`                 | `number`                                                                                                                              | Unbounded finite number             | `preset.surface.border.opacity`                 | Sets border alpha opacity                                      |
| `surface.elevation.model`                | `"none" \| "layered-shadow" \| "ambient-glow" \| "neumorphic-dual" \| "hard-offset" \| "clay-puff" \| "bevel-tactile" \| "neon-glow"` | Member of `VALID_ELEVATION_MODELS`  | `preset.surface.elevation.model`                | Selects depth and shadow rendering model                       |
| `surface.elevation.intensity`            | `number`                                                                                                                              | Unbounded finite number             | `preset.surface.elevation.intensity`            | Scales shadow opacity and glow strength                        |
| `surface.elevation.offsetScale`          | `number`                                                                                                                              | Unbounded finite number             | `preset.surface.elevation.offsetScale`          | Scales vertical and horizontal shadow offset distance          |
| `surface.texture.noiseOpacity`           | `number`                                                                                                                              | `0`–`0.15`                          | `preset.surface.texture.noiseOpacity`           | Controls procedural surface grain overlay opacity              |
| `surface.texture.grainScale`             | `number`                                                                                                                              | Unbounded finite number             | `preset.surface.texture.grainScale`             | Scales procedural grain tile frequency                         |

_Source: `packages/ui/src/config/types/surface-axis-config.ts`, `packages/ui/src/config/utils/validate-config.ts`, and `packages/ui/src/config/utils/resolve-config.ts`._

## Typography Scale Axis

The `typographyScale` axis extends the required `typography` root object with secondary font stacks, modular scale parameters, weight mappings, and typographic features. In `ResolvedVolouxConfig`, these fields merge into `resolved.typography`.

| Property Path                         | Type / Allowed Values | Validated Range         | Default                                                                                         | Effect                                                            |
| ------------------------------------- | --------------------- | ----------------------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `typographyScale.fontFamily.display`  | `readonly string[]`   | String array            | `preset.typography?.defaultFontStacks?.display ?? resolvedSans`                                 | Sets display heading font stack                                   |
| `typographyScale.fontFamily.serif`    | `readonly string[]`   | String array            | `preset.typography?.defaultFontStacks?.serif ?? ["Georgia", "serif"]`                           | Sets editorial serif font stack                                   |
| `typographyScale.fontFamily.mono`     | `readonly string[]`   | String array            | `preset.typography?.defaultFontStacks?.mono ?? ["ui-monospace", "SFMono-Regular", "monospace"]` | Sets monospace font stack for code and numeric tables             |
| `typographyScale.scaleRatio`          | `number`              | Unbounded finite number | `preset.typography?.scaleRatio ?? 1.2`                                                          | Sets modular ratio between adjacent type steps                    |
| `typographyScale.weights.regular`     | `number`              | Unbounded finite number | `preset.typography?.weights?.regular ?? 400`                                                    | Sets numeric weight for regular body copy                         |
| `typographyScale.weights.medium`      | `number`              | Unbounded finite number | `preset.typography?.weights?.medium ?? 500`                                                     | Sets numeric weight for UI labels and controls                    |
| `typographyScale.weights.semibold`    | `number`              | Unbounded finite number | `preset.typography?.weights?.semibold ?? 600`                                                   | Sets numeric weight for subheadings and emphasized labels         |
| `typographyScale.weights.bold`        | `number`              | Unbounded finite number | `preset.typography?.weights?.bold ?? 700`                                                       | Sets numeric weight for primary headings and strong text          |
| `typographyScale.lineHeightScale`     | `number`              | Unbounded finite number | `preset.typography?.lineHeightScale ?? 1.45`                                                    | Sets baseline unitless line-height multiplier                     |
| `typographyScale.letterSpacingOffset` | `number`              | Unbounded finite number | `preset.typography?.letterSpacingOffset ?? 0`                                                   | Applies global tracking offset in `em` units                      |
| `typographyScale.tabularNumerals`     | `boolean`             | Boolean                 | `true`                                                                                          | Enables fixed-width `tabular-nums` alignment for numeric readouts |
| `typographyScale.opticalSizing`       | `boolean`             | Boolean                 | `true`                                                                                          | Enables variable-font `font-optical-sizing` adjustments           |
| `typographyScale.maxFontScale`        | `number`              | Unbounded finite number | `2`                                                                                             | Caps dynamic OS text scaling multiplier for layout stability      |

_Source: `packages/ui/src/config/types/typography-scale-config.ts` and `packages/ui/src/config/utils/resolve-config.ts`._

## Geometry Scale Axis

The `geometryScale` axis refines spacing density, nested corner geometry, touch accessibility floors, control heights, and maximum corner radii. In `ResolvedVolouxConfig`, these fields merge into `resolved.geometry`.

| Property Path                      | Type / Allowed Values                      | Validated Range         | Default                               | Effect                                                                 |
| ---------------------------------- | ------------------------------------------ | ----------------------- | ------------------------------------- | ---------------------------------------------------------------------- |
| `geometryScale.density`            | `"compact" \| "comfortable" \| "spacious"` | TypeScript union        | `"comfortable"`                       | Adjusts padding and vertical rhythm across components                  |
| `geometryScale.concentricRadius`   | `boolean`                                  | Boolean                 | `true`                                | Subtracts container padding from outer radius for nested child corners |
| `geometryScale.touchTargetMin`     | `number`                                   | Unbounded finite number | `44` (px)                             | Sets minimum interactive hit-target dimension in pixels                |
| `geometryScale.controlHeightRatio` | `number`                                   | Unbounded finite number | `1`                                   | Scales interactive control heights relative to density defaults        |
| `geometryScale.borderRadiusCap`    | `number`                                   | Unbounded finite number | `preset.borderRadiusCap ?? 9999` (px) | Clamps maximum rendered corner radius across all components            |

_Source: `packages/ui/src/config/types/geometry-scale-config.ts` and `packages/ui/src/config/utils/resolve-config.ts`._

## Motion Axis

The `motion` axis configures animation pacing, spring physics, cubic-bezier easing curves, reduced-motion fallbacks, and shared layout transitions.

| Property Path               | Type / Allowed Values                                     | Validated Range         | Default                              | Effect                                                                  |
| --------------------------- | --------------------------------------------------------- | ----------------------- | ------------------------------------ | ----------------------------------------------------------------------- |
| `motion.profile`            | `"snappy" \| "fluid" \| "playful" \| "calm" \| "instant"` | TypeScript union        | `preset.motionProfile`               | Selects baseline duration scale, spring constants, and easing curves    |
| `motion.durationScale`      | `number`                                                  | Unbounded finite number | `profileDefaults.durationScale`      | Multiplies all timed transition durations (`0` disables duration)       |
| `motion.springs.micro`      | `{ stiffness: number; damping: number; mass: number }`    | Finite numbers          | `profileDefaults.springs.micro`      | Configures spring physics for micro-interactions (toggles, presses)     |
| `motion.springs.standard`   | `{ stiffness: number; damping: number; mass: number }`    | Finite numbers          | `profileDefaults.springs.standard`   | Configures spring physics for menus, dialogs, and popovers              |
| `motion.springs.expressive` | `{ stiffness: number; damping: number; mass: number }`    | Finite numbers          | `profileDefaults.springs.expressive` | Configures spring physics for drawers, sheets, and hero transitions     |
| `motion.easing.enter`       | `readonly [number, number, number, number]`               | Four-number tuple       | `profileDefaults.easing.enter`       | Sets cubic-bezier control points for entering elements                  |
| `motion.easing.exit`        | `readonly [number, number, number, number]`               | Four-number tuple       | `profileDefaults.easing.exit`        | Sets cubic-bezier control points for exiting elements                   |
| `motion.easing.standard`    | `readonly [number, number, number, number]`               | Four-number tuple       | `profileDefaults.easing.standard`    | Sets cubic-bezier control points for in-place state transitions         |
| `motion.reducedMotion`      | `"system" \| "fade" \| "instant"`                         | TypeScript union        | `"system"`                           | Controls motion degradation under reduced-motion accessibility settings |
| `motion.layoutTransitions`  | `boolean`                                                 | Boolean                 | `true`                               | Enables or disables animated layout reflow transitions                  |

_Source: `packages/ui/src/config/types/motion-axis-config.ts` and `packages/ui/src/config/utils/resolve-config.ts`._

### Default Motion Profiles

Whenever a configuration omits `motion.durationScale`, `motion.springs.*`, or `motion.easing.*`, `resolveConfig` populates exact values from `defaultMotionProfiles`.

| Profile   | Duration Scale | Micro Spring (`stiffness`, `damping`, `mass`) | Standard Spring (`stiffness`, `damping`, `mass`) | Expressive Spring (`stiffness`, `damping`, `mass`) | Enter Easing            | Exit Easing         | Standard Easing        |
| --------- | -------------- | --------------------------------------------- | ------------------------------------------------ | -------------------------------------------------- | ----------------------- | ------------------- | ---------------------- |
| `snappy`  | `0.85`         | `620, 38, 0.7`                                | `420, 32, 0.9`                                   | `280, 26, 1`                                       | `[0.16, 1, 0.3, 1]`     | `[0.7, 0, 0.84, 0]` | `[0.2, 0, 0, 1]`       |
| `fluid`   | `1`            | `520, 34, 0.8`                                | `320, 28, 1`                                     | `210, 22, 1.1`                                     | `[0.16, 1, 0.3, 1]`     | `[0.7, 0, 0.84, 0]` | `[0.22, 1, 0.36, 1]`   |
| `playful` | `1.1`          | `480, 30, 0.85`                               | `290, 18, 1`                                     | `190, 15, 1.1`                                     | `[0.34, 1.56, 0.64, 1]` | `[0.4, 0, 1, 1]`    | `[0.25, 1.25, 0.5, 1]` |
| `calm`    | `1.25`         | `340, 36, 1`                                  | `220, 30, 1.1`                                   | `150, 26, 1.2`                                     | `[0.25, 0.8, 0.25, 1]`  | `[0.4, 0, 1, 1]`    | `[0.4, 0, 0.2, 1]`     |
| `instant` | `0`            | `1000, 100, 0.5`                              | `1000, 100, 0.5`                                 | `1000, 100, 0.5`                                   | `[0, 0, 1, 1]`          | `[0, 0, 1, 1]`      | `[0, 0, 1, 1]`         |

_Source: `packages/ui/src/config/constants/default-motion-profiles.ts`._

## Interaction Axis

The `interaction` axis separates into five baseline feedback sub-axes (`press`, `hover`, `focusRing`, `haptics`, `audio`) and four runtime-validated direct-manipulation sub-axes (`gestures`, `dragAndDrop`, `resizing`, `scrubbing`).

### Baseline Feedback Sub-Axes

| Property Path                      | Type / Allowed Values                                          | Validated Range         | Default                                   | Effect                                                                  |
| ---------------------------------- | -------------------------------------------------------------- | ----------------------- | ----------------------------------------- | ----------------------------------------------------------------------- |
| `interaction.press.scale`          | `number`                                                       | Unbounded finite number | `preset.interaction.press.scale`          | Sets active press transform scale factor                                |
| `interaction.press.opacity`        | `number`                                                       | Unbounded finite number | `preset.interaction.press.opacity`        | Sets active press opacity factor                                        |
| `interaction.press.effect`         | `"ripple" \| "tint" \| "specular-shift" \| "indent" \| "none"` | TypeScript union        | `preset.interaction.press.effect`         | Selects visual press feedback treatment                                 |
| `interaction.hover.lift`           | `number`                                                       | Unbounded finite number | `preset.interaction.hover.lift`           | Sets upward hover translation in pixels                                 |
| `interaction.hover.glow`           | `number`                                                       | Unbounded finite number | `preset.interaction.hover.glow`           | Sets hover luminance glow intensity                                     |
| `interaction.hover.magnetism`      | `number`                                                       | Unbounded finite number | `preset.interaction.hover.magnetism`      | Sets pointer-tracking magnetic pull strength                            |
| `interaction.focusRing.width`      | `number`                                                       | Unbounded finite number | `preset.interaction.focusRing.width`      | Sets focus indicator stroke width in pixels                             |
| `interaction.focusRing.offset`     | `number`                                                       | Unbounded finite number | `preset.interaction.focusRing.offset`     | Sets gap between component edge and focus ring in pixels                |
| `interaction.focusRing.style`      | `"solid" \| "glow" \| "double"`                                | TypeScript union        | `preset.interaction.focusRing.style`      | Selects focus indicator visual style                                    |
| `interaction.focusRing.visibility` | `"keyboard-only" \| "always"`                                  | TypeScript union        | `preset.interaction.focusRing.visibility` | Determines whether pointer focus renders the focus ring                 |
| `interaction.haptics.enabled`      | `boolean`                                                      | Boolean                 | `true`                                    | Enables or disables tactile haptic triggers on supported native devices |
| `interaction.haptics.intensity`    | `"subtle" \| "standard" \| "crisp"`                            | TypeScript union        | `"standard"`                              | Selects haptic feedback amplitude profile                               |
| `interaction.audio.enabled`        | `boolean`                                                      | Boolean                 | `false`                                   | Enables or disables synthesized UI audio cues                           |
| `interaction.audio.profile`        | `"none" \| "subtle" \| "tactile"`                              | TypeScript union        | `"none"`                                  | Selects UI sound effect profile                                         |

_Source: `packages/ui/src/config/types/interaction-axis-config.ts` and `packages/ui/src/config/utils/resolve-config.ts`._

### Direct-Manipulation Sub-Axes

`validateConfig` validates every numeric threshold and enum literal in `gestures`, `dragAndDrop`, `resizing`, and `scrubbing` against strict inclusive bounds.

| Property Path                                  | Type / Allowed Values         | Validated Range                       | Default  | Effect                                                                    |
| ---------------------------------------------- | ----------------------------- | ------------------------------------- | -------- | ------------------------------------------------------------------------- |
| `interaction.gestures.enabled`                 | `boolean`                     | Boolean                               | `true`   | Enables touch and pointer gesture recognizers                             |
| `interaction.gestures.swipeThresholdPx`        | `number`                      | `16`–`240` (px)                       | `48`     | Minimum travel distance to register a swipe gesture                       |
| `interaction.gestures.swipeVelocityPxPerSec`   | `number`                      | `100`–`2000` (px/s)                   | `520`    | Minimum flick velocity to register a swipe gesture                        |
| `interaction.gestures.longPressDelayMs`        | `number`                      | `200`–`1500` (ms)                     | `480`    | Hold duration before firing a long-press action                           |
| `interaction.gestures.doubleTapWindowMs`       | `number`                      | `150`–`600` (ms)                      | `300`    | Maximum interval between taps to recognize a double-tap                   |
| `interaction.gestures.pinchZoom`               | `boolean`                     | Boolean                               | `true`   | Enables two-finger pinch-to-zoom gestures                                 |
| `interaction.gestures.rubberBand`              | `boolean`                     | Boolean                               | `true`   | Enables elastic overscroll resistance at scroll boundaries                |
| `interaction.gestures.pullToRefresh`           | `boolean`                     | Boolean                               | `true`   | Enables pull-to-refresh gesture handling in scrollable containers         |
| `interaction.dragAndDrop.enabled`              | `boolean`                     | Boolean                               | `true`   | Enables drag-and-drop reordering and transfer primitives                  |
| `interaction.dragAndDrop.activationDistancePx` | `number`                      | `0`–`32` (px)                         | `6`      | Pointer travel distance required before initiating a drag                 |
| `interaction.dragAndDrop.touchLongPressToDrag` | `boolean`                     | Boolean                               | `true`   | Requires a long press before initiating touch drags to preserve scrolling |
| `interaction.dragAndDrop.dropPreviewStyle`     | `"line" \| "ghost" \| "slot"` | Member of `VALID_DROP_PREVIEW_STYLES` | `"line"` | Selects visual insertion indicator during drag operations                 |
| `interaction.dragAndDrop.autoScrollEdgePx`     | `number`                      | `0`–`160` (px)                        | `48`     | Edge zone thickness that triggers container auto-scrolling while dragging |
| `interaction.resizing.enabled`                 | `boolean`                     | Boolean                               | `true`   | Enables split-pane and resizable panel handles                            |
| `interaction.resizing.handleHitWidthPx`        | `number`                      | `4`–`24` (px)                         | `10`     | Interactive hit area width for resize handles                             |
| `interaction.resizing.snapToGridPx`            | `number`                      | `0`–`64` (px)                         | `0`      | Quantizes resize increments to grid pixels (`0` disables snapping)        |
| `interaction.resizing.doubleClickReset`        | `boolean`                     | Boolean                               | `true`   | Allows double-clicking a resize handle to restore default dimensions      |
| `interaction.resizing.showDimensionHud`        | `boolean`                     | Boolean                               | `true`   | Displays a live pixel or percentage readout HUD during resize drags       |
| `interaction.scrubbing.enabled`                | `boolean`                     | Boolean                               | `true`   | Enables drag-to-scrub numeric inputs and timeline controls                |
| `interaction.scrubbing.sensitivity`            | `number`                      | `0.25`–`4`                            | `1`      | Scales value delta per pixel of pointer travel                            |
| `interaction.scrubbing.fineMultiplier`         | `number`                      | `0.01`–`1`                            | `0.1`    | Precision multiplier applied while holding the fine-control modifier key  |
| `interaction.scrubbing.coarseMultiplier`       | `number`                      | `1`–`100`                             | `10`     | Step multiplier applied while holding the coarse-control modifier key     |
| `interaction.scrubbing.holdRepeatDelayMs`      | `number`                      | `150`–`1000` (ms)                     | `380`    | Initial hold delay before stepper buttons begin repeating                 |
| `interaction.scrubbing.holdRepeatIntervalMs`   | `number`                      | `25`–`300` (ms)                       | `75`     | Repeat cadence interval while holding stepper controls                    |

_Source: `packages/ui/src/config/types/interaction-axis-config.ts`, `packages/ui/src/config/utils/validate-config.ts`, and `packages/ui/src/config/utils/resolve-config.ts`._

## Layout Axis

The `layout` axis defines responsive viewport breakpoints, text direction, safe-area inset handling, z-index stacking layers, scrollbar chrome, and cross-platform presentation mode.

| Property Path                 | Type / Allowed Values                     | Validated Range         | Default          | Effect                                                           |
| ----------------------------- | ----------------------------------------- | ----------------------- | ---------------- | ---------------------------------------------------------------- |
| `layout.breakpoints.sm`       | `number`                                  | Unbounded finite number | `640` (px)       | Small viewport threshold in pixels                               |
| `layout.breakpoints.md`       | `number`                                  | Unbounded finite number | `768` (px)       | Medium viewport threshold in pixels                              |
| `layout.breakpoints.lg`       | `number`                                  | Unbounded finite number | `1024` (px)      | Large viewport threshold in pixels                               |
| `layout.breakpoints.xl`       | `number`                                  | Unbounded finite number | `1280` (px)      | Extra-large viewport threshold in pixels                         |
| `layout.breakpoints.xxl`      | `number`                                  | Unbounded finite number | `1536` (px)      | Double-extra-large viewport threshold in pixels                  |
| `layout.direction`            | `"ltr" \| "rtl" \| "auto"`                | TypeScript union        | `"auto"`         | Controls logical reading and layout direction                    |
| `layout.safeArea`             | `"auto" \| "none"`                        | TypeScript union        | `"auto"`         | Controls automatic notch and home-indicator safe-area padding    |
| `layout.zIndex.sticky`        | `number`                                  | Unbounded finite number | `100`            | Stacking layer for sticky headers and toolbars                   |
| `layout.zIndex.dropdown`      | `number`                                  | Unbounded finite number | `200`            | Stacking layer for dropdown menus and select lists               |
| `layout.zIndex.overlay`       | `number`                                  | Unbounded finite number | `300`            | Stacking layer for modal backdrops and scrims                    |
| `layout.zIndex.modal`         | `number`                                  | Unbounded finite number | `400`            | Stacking layer for modal dialogs and sheets                      |
| `layout.zIndex.popover`       | `number`                                  | Unbounded finite number | `500`            | Stacking layer for floating popovers and pickers                 |
| `layout.zIndex.toast`         | `number`                                  | Unbounded finite number | `600`            | Stacking layer for toast notifications                           |
| `layout.zIndex.tooltip`       | `number`                                  | Unbounded finite number | `700`            | Stacking layer for tooltips                                      |
| `layout.scrollbar`            | `"native" \| "overlay-thin" \| "hidden"`  | TypeScript union        | `"overlay-thin"` | Configures scrollbar presentation on web targets                 |
| `layout.adaptivePresentation` | `"auto" \| "web-style" \| "native-style"` | TypeScript union        | `"auto"`         | Controls whether overlays adapt to native sheets or web popovers |

_Source: `packages/ui/src/config/types/layout-axis-config.ts`, `packages/ui/src/config/constants/default-breakpoints.ts`, `packages/ui/src/config/constants/default-z-index.ts`, and `packages/ui/src/config/utils/resolve-config.ts`._

## Icons Axis

The `icons` axis standardizes SVG icon stroke weight, line cap geometry, optical weight matching, and default square dimensions.

| Property Path              | Type / Allowed Values | Validated Range         | Default                                  | Effect                                                      |
| -------------------------- | --------------------- | ----------------------- | ---------------------------------------- | ----------------------------------------------------------- |
| `icons.strokeWidth`        | `number`              | Unbounded finite number | `preset.icons?.strokeWidth ?? 1.75` (px) | Sets default vector stroke width                            |
| `icons.lineCap`            | `"round" \| "square"` | TypeScript union        | `preset.icons?.lineCap ?? "round"`       | Sets SVG stroke line-cap style                              |
| `icons.opticalWeightMatch` | `boolean`             | Boolean                 | `true`                                   | Scales icon stroke slightly with adjacent typography weight |
| `icons.defaultSize`        | `number`              | Unbounded finite number | `20` (px)                                | Sets default icon width and height in pixels                |

_Source: `packages/ui/src/config/types/icons-axis-config.ts` and `packages/ui/src/config/utils/resolve-config.ts`._

## Component Defaults Axis

The `defaults` axis assigns global default visual emphasis and behavioral defaults for core interactive primitives.

| Property Path                  | Type / Allowed Values                                                                           | Validated Range                             | Default                              | Effect                                                          |
| ------------------------------ | ----------------------------------------------------------------------------------------------- | ------------------------------------------- | ------------------------------------ | --------------------------------------------------------------- |
| `defaults.button.emphasis`     | `"solid" \| "soft" \| "outline" \| "ghost" \| "glass"`                                          | TypeScript union                            | `preset.defaults.button.emphasis`    | Sets default `Button` visual emphasis variant                   |
| `defaults.input.emphasis`      | `"solid" \| "soft" \| "outline" \| "ghost" \| "glass"`                                          | TypeScript union                            | `preset.defaults.input.emphasis`     | Sets default form input visual emphasis variant                 |
| `defaults.sheet.backdropBlur`  | `boolean`                                                                                       | Boolean                                     | `preset.defaults.sheet.backdropBlur` | Enables or disables backdrop blur behind modal sheets           |
| `defaults.toast.position`      | `"top-start" \| "top-center" \| "top-end" \| "bottom-start" \| "bottom-center" \| "bottom-end"` | TypeScript union                            | `"bottom-end"`                       | Sets default screen anchor for toast notifications              |
| `defaults.date.firstDayOfWeek` | `0 \| 1 \| 2 \| 3 \| 4 \| 5 \| 6`                                                               | Integer `0` (Sunday) through `6` (Saturday) | `0`                                  | Sets starting weekday column for calendar and date-picker grids |

_Source: `packages/ui/src/config/types/component-defaults-config.ts` and `packages/ui/src/config/utils/resolve-config.ts`._

## Validation and JSON Schema

`@voloux/ui/config` exports two contract utilities for build-time and runtime validation: `validateConfig` and `generateConfigJsonSchema`.

### Runtime Validation Contract

`validateConfig(input: unknown): ConfigValidationResult` parses an untrusted JSON payload, checks all required fields, root allowlists, color formats, enum sets, and numeric bounds, and returns a discriminated union:

```ts
export interface ConfigValidationIssue {
  readonly path: string;
  readonly message: string;
}

export type ConfigValidationResult =
  | { readonly ok: true; readonly config: ResolvedVolouxConfig; readonly issues: readonly [] }
  | {
      readonly ok: false;
      readonly config: null;
      readonly issues: readonly ConfigValidationIssue[];
    };
```

When `ok` is `true`, `config` contains the fully resolved `ResolvedVolouxConfig` produced by `resolveConfig(input)` and `issues` is an empty array. When `ok` is `false`, `config` is `null` and `issues` lists every violation with its JSON Pointer `path` and human-readable `message`.

### JSON Schema Generation

`generateConfigJsonSchema(): Record<string, unknown>` emits a JSON Schema Draft 2020-12 document (`$schema: "https://json-schema.org/draft/2020-12/schema"`, `$id: "https://voloux.dev/schemas/config-v1.json"`, `title: "Voloux Uniform Configuration"`). The generated schema enforces `additionalProperties: false` on the root object as well as on `palette`, `typography`, `typography.fontFamily`, and `geometry`. It encodes all 16 `preset` enum values alongside all valid `surface.material`, `surface.border.style`, and `surface.elevation.model` literals. It also embeds exact minimum, maximum, and default constraints for all four direct-manipulation sub-axes under `interaction`.
