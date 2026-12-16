# Voloux UI Documentation Index

`@voloux/ui` is a configuration-driven React Web and React Native component library with 126 components, 16 visual presets, OKLCH color tokens, spring physics motion, and 2,078 embedded Bootstrap Icons. Use this index to locate the exact documentation file, subpath export, and setup sequence for your task.

## Prerequisites

- **Runtime:** Node.js `>=22.0.0` and React `>=19.0.0`.
- **Platform peer dependencies:** Install `react-dom >=19.0.0` for web apps or `react-native >=0.76.0` for native apps. Both peers are optional in `package.json` so single-platform projects install only what they need.

## Task and Subpath Navigation Matrix

Route each engineering task to the matching guide and `@voloux/ui` subpath export.

| Engineering Task                                          | Documentation Guide                                     | Primary Subpath Exports                              |
| --------------------------------------------------------- | ------------------------------------------------------- | ---------------------------------------------------- |
| Author or validate `voloux.config.json` axes              | [Configuration Reference](./configuration-reference.md) | `@voloux/ui/config`                                  |
| Choose a visual preset or customize surfaces              | [Presets and Recipes](./presets-and-recipes.md)         | `@voloux/ui/config`, `@voloux/ui/surface`            |
| Import UI components by domain                            | [Usage and Patterns](./usage-and-patterns.md)           | `@voloux/ui` or `@voloux/ui/<domain>`                |
| Render embedded icons or custom icon adapters             | [Usage and Patterns](./usage-and-patterns.md)           | `@voloux/ui`, `@voloux/ui/primitives`                |
| Configure gestures, resizing, scrubbing, or tactile hooks | [Usage and Patterns](./usage-and-patterns.md)           | `@voloux/ui`, `@voloux/ui/motion`, `@voloux/ui/core` |
| Compile CSS, Tailwind themes, or native token modules     | [Usage and Patterns](./usage-and-patterns.md)           | `@voloux/ui/tokens`, `@voloux/ui/cli`                |
| Wire React Native vector and icon adapters                | [Usage and Patterns](./usage-and-patterns.md)           | `@voloux/ui/primitives`, `@voloux/ui/surface`        |

_Source: `@voloux/ui` package manifest (`packages/ui/package.json`) and root barrel (`packages/ui/src/index.ts`)._

## Subpath Export Inventory

Import from the root `@voloux/ui` entrypoint for convenience or from a specific subpath to keep module boundaries narrow.

| Subpath                                           | Purpose                                                                                                                                                                    | Platform Condition                   |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| `@voloux/ui`                                      | Root barrel exporting all 126 components, eight interaction hooks, provider, token utilities, and config helpers                                                           | `react-native`, `browser`, `default` |
| `@voloux/ui/config`                               | `validateConfig`, `collectConfigIssues`, `resolveConfig`, `mergeConfig`, `generateConfigJsonSchema`, `configSchema`, `presetDefinitions`, `validPresets`, and config types | Universal                            |
| `@voloux/ui/tokens`                               | `compileTokens`, `auditTokenContrast`, `emitWebCss`, `emitTailwindThemeCss`, `emitNativeTokenModule`, and OKLCH helpers                                                    | Universal                            |
| `@voloux/ui/core`                                 | Headless state machines, virtual windowing, diffing, QR encoding, and gesture geometry utilities                                                                           | Universal                            |
| `@voloux/ui/motion`                               | Spring solvers, `MotionView`, `useSpringValue`, `useDragSpring`, `useHaptics`, and `useTactileAudio`                                                                       | `react-native`, `browser`, `default` |
| `@voloux/ui/surface`                              | `VolouxProvider`, `SurfaceFrame`, `InteractiveSurface`, `useVolouxConfig`, `useVolouxTokens`, `useBreakpoint`, and `useColorScheme`                                        | `react-native`, `browser`, `default` |
| `@voloux/ui/primitives`                           | Cross-platform primitives (`Box`, `TextPrimitive`, `Icon`, `VectorCanvas`) and adapter contexts                                                                            | `react-native`, `browser`, `default` |
| `@voloux/ui/cli`                                  | Programmatic CLI runners (`runVolouxCli`, `runInitCommand`, `runValidateCommand`, `runCompileCommand`, `runAuditContrastCommand`)                                          | Node.js                              |
| `@voloux/ui/layout` through `@voloux/ui/surfaces` | 12 domain barrels: `layout`, `typography`, `actions`, `forms`, `selection`, `temporal`, `navigation`, `overlays`, `feedback`, `collections`, `media`, `surfaces`           | Universal                            |

_Source: `packages/ui/package.json` `exports` map._

## Quick Start

Follow these four steps to configure, mount, and verify `@voloux/ui`.

### 1. Create a Minimal `voloux.config.json`

Every valid configuration requires five root keys: `version`, `preset`, `palette`, `typography`, and `geometry`. Unknown root keys fail validation.

```json
{
  "$schema": "https://voloux.dev/schemas/config-v1.json",
  "version": "1.0",
  "preset": "liquid-glass",
  "palette": { "brand": "#2563EB", "neutral": "#64748B" },
  "typography": { "fontFamily": { "sans": ["Inter", "system-ui", "sans-serif"] }, "baseSize": 16 },
  "geometry": { "spacingUnit": 4, "radiusBase": 10 }
}
```

### 2. Mount `VolouxProvider` on React Web

Wrap your application root with `VolouxProvider` and pass your configuration object.

```tsx
import { Button, Icon, Stack, VolouxProvider } from "@voloux/ui";

import config from "./voloux.config.json";

export function App() {
  return (
    <VolouxProvider config={config}>
      <Stack direction="row" gap="md" align="center">
        <Icon name="stars" size="md" tone="brand" />
        <Button variant="solid">Continue</Button>
      </Stack>
    </VolouxProvider>
  );
}
```

### 3. Mount `VolouxProvider` on React Native

Metro and React Native bundlers resolve the `"react-native"` export condition automatically. Pass your configuration to `VolouxProvider` and supply a `VectorRendererAdapterContext` or `IconAdapterContext` value so icons render natively.

```tsx
import { Button, Stack, VolouxProvider } from "@voloux/ui";

import config from "./voloux.config.json";

export function NativeApp() {
  return (
    <VolouxProvider config={config} scheme="system">
      <Stack direction="column" gap="md">
        <Button variant="solid">Continue</Button>
      </Stack>
    </VolouxProvider>
  );
}
```

### 4. Override Settings in a Subtree

Nest a second `VolouxProvider` with a partial configuration or explicit `scheme` to isolate a section of the UI without mutating the root theme.

```tsx
import { Button, Card, VolouxProvider } from "@voloux/ui";

export function TerminalPreview() {
  return (
    <VolouxProvider config={{ preset: "terminal" }} scheme="dark">
      <Card>
        <Button variant="solid">Run Diagnostics</Button>
      </Card>
    </VolouxProvider>
  );
}
```

## Verification

Run the CLI validator against your configuration file to confirm that all required keys, color values, and numeric bounds pass schema checks:

```bash
npx voloux-ui validate voloux.config.json
```

A zero exit code confirms a valid configuration. Any validation issue prints its JSON Pointer path and message to standard error.
