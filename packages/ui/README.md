# `@voloux/ui`

`@voloux/ui` is a configuration-driven React Web, React Native, and Electron desktop UI library. It ships 126 components, 16 visual presets, OKLCH color tokens, spring physics motion, and 2,078 embedded Bootstrap Icons.

## Prerequisites and Installation

Install `@voloux/ui` alongside React `>=19.0.0` and the target platform runtime (`react-dom >=19.0.0` for Web and Electron renderers or `react-native >=0.76.0` for mobile; both platform peers are optional).

```bash
pnpm add @voloux/ui react react-dom
```

For React Native projects, install `react-native` instead of `react-dom`:

```bash
pnpm add @voloux/ui react react-native
```

Running the bundled `voloux-ui` CLI requires Node.js `>=22.0.0`.

## Quick Start

1. **Generate a configuration file:** Run the CLI initializer to create `voloux.config.json`.

   ```bash
   npx voloux-ui init --preset liquid-glass
   ```

2. **Wrap the application in `VolouxProvider`:** Pass the configuration and render any of the 126 components or 2,078 embedded icons.

   ```tsx
   import { Button, Icon, Stack, VolouxProvider } from "@voloux/ui";

   import config from "./voloux.config.json";

   export function App() {
     return (
       <VolouxProvider config={config}>
         <Stack direction="horizontal" gap="3" align="center">
           <Icon name="check-circle" size="md" tone="success" />
           <Button emphasis="solid">Save Changes</Button>
         </Stack>
       </VolouxProvider>
     );
   }
   ```

3. **Verify configuration and contrast:** Run both CLI checks before shipping.

   ```bash
   npx voloux-ui validate voloux.config.json
   npx voloux-ui audit-contrast voloux.config.json
   ```

## Subpath Exports

`@voloux/ui` exposes tree-shakeable ESM subpaths with automatic `"react-native"`, `"electron"`, and `"browser"` export conditions:

| Subpath                 | Contents                                                                                                                                                                     |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@voloux/ui`            | Root barrel with all 126 components, nine interaction hooks, `VolouxProvider`, `ElectronAdapterContext`, token controllers, and config controllers                           |
| `@voloux/ui/config`     | `ConfigController`, `ConfigModel`, `ConfigSchemaModel`, `configSchema`, `presetDefinitions`, and `validPresets`                                                              |
| `@voloux/ui/tokens`     | `TokenCompilerController`, `ContrastAuditController`, `ColorSpaceController`, `ContrastGuardModel`, `WebCssView`, `TailwindThemeCssView`, and `NativeTokenModuleView`        |
| `@voloux/ui/core`       | Shared MVC base classes (`BaseModel`, `BaseController`, `BaseView`, `BaseStyleResolver`, `useMvcController`), `ElectronBridgeController`, and state machine modules          |
| `@voloux/ui/i18n`       | `VolouxI18nProvider`, `useVolouxMessages`, `formatMessage`, `enMessages`, and 10 tree-shakeable locale bundles (`@voloux/ui/i18n/locales/{en,es,fr,de,ja,zh,ar,he,pt,ko}`)   |
| `@voloux/ui/motion`     | `SpringSolverController`, `MotionTimingController`, `HapticsController`, `MotionView`, `useSpringValue`, `useHaptics`, and `useTactileAudio`                                 |
| `@voloux/ui/surface`    | `VolouxProvider`, `SurfaceFrame`, `InteractiveSurface`, `ThemeController`, `BreakpointController`, `useVolouxConfig`, `useVolouxTokens`, and `useColorScheme`                |
| `@voloux/ui/primitives` | Cross-platform primitives (`Box`, `TextPrimitive`, `Icon`, `VectorCanvas`), `IconRegistryController`, and Web, React Native, and Electron adapter contexts                   |
| `@voloux/ui/testing`    | First-party semantic testing harnesses (`ButtonHarness`, `ModalHarness`, `SelectHarness`, `ComboboxHarness`, `DataTableHarness`, and seven more) plus `HarnessDomController` |
| `@voloux/ui/cli`        | Programmatic MVC CLI controllers (`VolouxCliController`, `InitCommandController`, `ValidateCommandController`, `CompileCommandController`, `AuditContrastCommandController`) |
| `@voloux/ui/<domain>`   | 12 domain barrels: `layout`, `typography`, `actions`, `forms`, `selection`, `temporal`, `navigation`, `overlays`, `feedback`, `collections`, `media`, `surfaces`             |

_Source: `packages/ui/package.json`._

## `voloux-ui` CLI Commands

| Command                                                     | Purpose                                                                                                                     |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `voloux-ui init [--preset <name>] [--out <path>] [--force]` | Writes a starter `voloux.config.json` (defaults to `liquid-glass`); refuses to overwrite an existing file without `--force` |
| `voloux-ui validate [path]`                                 | Validates a configuration file against the Voloux v1.0 schema                                                               |
| `voloux-ui compile [path] [--tailwind] [--out-dir <dir>]`   | Compiles `voloux.css`, `voloux.tokens.native.ts`, `voloux.schema.json`, and optional `voloux.tailwind.css`                  |
| `voloux-ui audit-contrast [path]`                           | Audits WCAG and APCA contrast ratios across light and dark token ramps                                                      |

_Source: `packages/ui/src/cli/controllers/voloux_cli_controller.ts` and `packages/ui/src/cli/controllers/*.ts`._

Every command exits with code `1` and writes a readable message to stderr when the configuration file is missing, invalid JSON, or violates the schema. Schema errors list each issue with its JSON Pointer path, and flags accept both `--flag value` and `--flag=value`.

## Documentation

Read the full documentation set in the repository:

- [Voloux Documentation Hub](../../docs/README.md)
- [UI Documentation Index](../../docs/ui/README.md)
- [Configuration Reference](../../docs/ui/configuration-reference.md)
- [Presets and Recipes](../../docs/ui/presets-and-recipes.md)
- [Usage and Patterns](../../docs/ui/usage-and-patterns.md)

## License

MIT. See [LICENSE](../../LICENSE).
