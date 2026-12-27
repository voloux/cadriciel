[Voloux Documentation Hub](../README.md) / UI Library

# Voloux UI Documentation Index

`@voloux/ui` is a configuration-driven React Web, React Native, and Electron desktop component library with 126 components, 16 visual presets, OKLCH color tokens, spring physics motion, and 2,078 embedded Bootstrap Icons. Use this index to locate the exact documentation file, subpath export, and setup sequence for your task.

## Prerequisites

- **Runtime:** Node.js `>=22.0.0` and React `>=19.0.0`.
- **Platform peer dependencies:** Install `react-dom >=19.0.0` for Web or Electron renderer apps, or `react-native >=0.76.0` for mobile apps. Both peers are optional in `package.json` so single-platform projects install only what they need.

## Task and Subpath Navigation Matrix

Route each engineering task to the matching guide and `@voloux/ui` subpath export.

| Engineering Task                                          | Documentation Guide                                                                                                                           | Primary Subpath Exports                              |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Author or validate `voloux.config.json` axes              | [Configuration Reference](./configuration-reference.md)                                                                                       | `@voloux/ui/config`                                  |
| Choose a visual preset or customize surfaces              | [Presets and Recipes](./presets-and-recipes.md)                                                                                               | `@voloux/ui/config`, `@voloux/ui/surface`            |
| Import UI components by domain                            | [Usage and Patterns](./usage-and-patterns.md)                                                                                                 | `@voloux/ui` or `@voloux/ui/<domain>`                |
| Render embedded icons or custom icon adapters             | [Usage and Patterns](./usage-and-patterns.md)                                                                                                 | `@voloux/ui`, `@voloux/ui/primitives`                |
| Configure gestures, resizing, scrubbing, or tactile hooks | [Usage and Patterns](./usage-and-patterns.md)                                                                                                 | `@voloux/ui`, `@voloux/ui/motion`, `@voloux/ui/core` |
| Compile CSS, Tailwind themes, or native token modules     | [Usage and Patterns](./usage-and-patterns.md)                                                                                                 | `@voloux/ui/tokens`, `@voloux/ui/cli`                |
| Wire React Native and Electron desktop adapters           | [Usage and Patterns](./usage-and-patterns.md)                                                                                                 | `@voloux/ui/primitives`, `@voloux/ui/surface`        |
| Localize internal labels and configure RTL direction      | [Usage and Patterns](./usage-and-patterns.md#internationalization-and-rtl-layout) and [Configuration Reference](./configuration-reference.md) | `@voloux/ui/i18n`, `@voloux/ui/i18n/locales/<lang>`  |
| Test components with semantic behavior harnesses          | [Usage and Patterns](./usage-and-patterns.md#semantic-testing-harnesses)                                                                      | `@voloux/ui/testing`                                 |

_Source: `@voloux/ui` package manifest (`packages/ui/package.json`) and root barrel (`packages/ui/src/index.ts`)._

## Subpath Export Inventory

Import from the root `@voloux/ui` entrypoint for convenience or from a specific subpath to keep module boundaries narrow.

| Subpath                                           | Purpose                                                                                                                                                                                                                                                                                                                          | Platform Condition                               |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `@voloux/ui`                                      | Root barrel exporting all 126 components, ten interaction hooks, provider, `ElectronAdapterContext`, token controllers, and config controllers                                                                                                                                                                                   | `react-native`, `electron`, `browser`, `default` |
| `@voloux/ui/config`                               | `ConfigController`, `ConfigModel`, `ConfigSchemaModel`, `configSchema`, `presetDefinitions`, `validPresets`, and config types                                                                                                                                                                                                    | Universal                                        |
| `@voloux/ui/tokens`                               | `TokenCompilerController`, `ContrastAuditController`, `ColorSpaceController`, `TonalFillResolver`, `WebCssView`, `TailwindThemeCssView`, `NativeTokenModuleView`, and OKLCH models                                                                                                                                               | Universal                                        |
| `@voloux/ui/core`                                 | Shared MVC base classes (`BaseModel`, `BaseController`, `BaseView`, `BaseStyleResolver`, `useMvcController`), `ElectronBridgeController`, `ShortcutRegistryController`, `OverlayStackController`, `InputModalityController`, `DevDiagnosticsController`, `UrlSanitizer`, `UnicodeTextHelper`, and headless state machine modules | Universal                                        |
| `@voloux/ui/i18n`                                 | `VolouxI18nProvider`, `useVolouxMessages`, `formatMessage`, default `enMessages`, and 10 tree-shakeable locale subpath bundles (`@voloux/ui/i18n/locales/{en,es,fr,de,ja,zh,ar,he,pt,ko}`)                                                                                                                                       | Universal                                        |
| `@voloux/ui/motion`                               | `SpringSolverController`, `MotionTimingController`, `HapticsController`, `MotionView`, `usePresence`, `useAnimationPaused`, `useSpringValue`, `useDragSpring`, `useHaptics`, and `useTactileAudio`                                                                                                                               | `react-native`, `electron`, `browser`, `default` |
| `@voloux/ui/surface`                              | `VolouxProvider`, `VolouxThemeScript`, `LiveAnnouncerRegion`, `SurfaceFrame`, `InteractiveSurface`, `ThemeController`, `BreakpointController`, `useConcentricRadius`, `useSurfaceContent`, `useSurfaceVariables`, `useLiveAnnouncer`, `useVolouxConfig`, `useVolouxTokens`, and `useColorScheme`                                 | `react-native`, `electron`, `browser`, `default` |
| `@voloux/ui/primitives`                           | Cross-platform primitives (`Box`, `TextPrimitive`, `Icon`, `VectorCanvas`, `SlotPrimitive`, `FocusScopePrimitive`, `PortalPrimitive`, `AnchorLayerPrimitive`, `LandmarkPrimitive`, `ScrimCutout`, `VisuallyHidden`, `NativeSelectPrimitive`), `IconRegistryController`, and platform adapter contexts                            | `react-native`, `electron`, `browser`, `default` |
| `@voloux/ui/testing`                              | First-party semantic testing harnesses (`ButtonHarness`, `ModalHarness`, `AlertDialogHarness`, `SelectHarness`, `ComboboxHarness`, `TabsHarness`, `DropdownMenuHarness`, `DataTableHarness`, `FormFieldHarness`, `ToastHarness`, `CommandPaletteHarness`, `TreeViewHarness`) and `HarnessDomController`                          | Universal                                        |
| `@voloux/ui/cli`                                  | Programmatic CLI controllers (`VolouxCliController`, `InitCommandController`, `ValidateCommandController`, `CompileCommandController`, `AuditContrastCommandController`)                                                                                                                                                         | Node.js                                          |
| `@voloux/ui/layout` through `@voloux/ui/surfaces` | 12 domain barrels: `layout`, `typography`, `actions`, `forms`, `selection`, `temporal`, `navigation`, `overlays`, `feedback`, `collections`, `media`, `surfaces`                                                                                                                                                                 | Universal                                        |

_Source: `packages/ui/package.json` `exports` map._

## Quick Start

Follow these five steps to configure, mount, and verify `@voloux/ui`.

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
      <Stack direction="horizontal" gap="3" align="center">
        <Icon name="stars" size="md" tone="brand" />
        <Button emphasis="solid">Continue</Button>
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
      <Stack direction="vertical" gap="3">
        <Button emphasis="solid">Continue</Button>
      </Stack>
    </VolouxProvider>
  );
}
```

### 4. Mount `VolouxProvider` in an Electron Desktop Renderer

Configure your bundler (`electron-vite`, Vite, or Webpack) with the `"electron"` package export condition so `@voloux/ui` resolves `*.electron.*` implementations automatically. Pass `electronAdapter` (backed by your `contextBridge` preload API) and `styleNonce` (for strict Content Security Policy headers) to `VolouxProvider`.

```tsx
import { Button, Stack, TopAppBar, VolouxProvider } from "@voloux/ui";

import config from "./voloux.config.json";

import type { ElectronAdapter } from "@voloux/ui";

export function DesktopApp({
  adapter,
  nonce,
}: {
  readonly adapter: ElectronAdapter;
  readonly nonce: string;
}) {
  return (
    <VolouxProvider config={config} electronAdapter={adapter} styleNonce={nonce}>
      <TopAppBar title="Voloux Desktop" desktopDragRegion="drag" />
      <Stack direction="horizontal" gap="3">
        <Button emphasis="solid">Open Workspace</Button>
      </Stack>
    </VolouxProvider>
  );
}
```

### 5. Override Settings in a Subtree

Nest a second `VolouxProvider` with a partial configuration or explicit `scheme` to isolate a section of the UI without mutating the root theme.

```tsx
import { Button, Card, VolouxProvider } from "@voloux/ui";

export function TerminalPreview() {
  return (
    <VolouxProvider config={{ preset: "terminal" }} scheme="dark">
      <Card>
        <Button emphasis="solid">Run Diagnostics</Button>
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
