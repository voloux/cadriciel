# `@voloux/ui`

`@voloux/ui` is a configuration-driven, cross-platform React Web and React Native UI component library with 126 components, 16 visual presets, OKLCH color tokens, spring physics motion, and 2,078 embedded Bootstrap Icons.

## Prerequisites and Installation

Install `@voloux/ui` alongside React `>=19.0.0` and your target platform runtime (`react-dom >=19.0.0` for web or `react-native >=0.76.0` for native; both platform peers are optional).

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

2. **Wrap your app in `VolouxProvider`:** Pass the configuration and render any of the 126 components or 2,078 embedded icons.

   ```tsx
   import { Button, Icon, Stack, VolouxProvider } from "@voloux/ui";

   import config from "./voloux.config.json";

   export function App() {
     return (
       <VolouxProvider config={config}>
         <Stack direction="row" gap="md" align="center">
           <Icon name="check-circle" size="md" tone="success" />
           <Button variant="solid">Save Changes</Button>
         </Stack>
       </VolouxProvider>
     );
   }
   ```

3. **Verify your configuration and contrast:** Run both CLI checks before shipping.

   ```bash
   npx voloux-ui validate voloux.config.json
   npx voloux-ui audit-contrast voloux.config.json
   ```

## Subpath Exports

`@voloux/ui` exposes tree-shakeable ESM subpaths with automatic `"react-native"` and `"browser"` export conditions:

| Subpath                 | Contents                                                                                                                                                         |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@voloux/ui`            | Root barrel with all 126 components, eight interaction hooks, `VolouxProvider`, token utilities, and config helpers                                              |
| `@voloux/ui/config`     | `validateConfig`, `collectConfigIssues`, `resolveConfig`, `mergeConfig`, `generateConfigJsonSchema`, `configSchema`, `presetDefinitions`, and `validPresets`     |
| `@voloux/ui/tokens`     | `compileTokens`, `auditTokenContrast`, `emitWebCss`, `emitTailwindThemeCss`, and `emitNativeTokenModule`                                                         |
| `@voloux/ui/core`       | Headless state machines, virtual windowing, diffing, QR matrix encoding, and gesture geometry math                                                               |
| `@voloux/ui/motion`     | Spring physics solvers, `MotionView`, `useSpringValue`, `useHaptics`, and `useTactileAudio`                                                                      |
| `@voloux/ui/surface`    | `VolouxProvider`, `SurfaceFrame`, `InteractiveSurface`, `useVolouxConfig`, `useVolouxTokens`, `useBreakpoint`, and `useColorScheme`                              |
| `@voloux/ui/primitives` | Cross-platform primitives (`Box`, `TextPrimitive`, `Icon`, `VectorCanvas`) and native adapter contexts                                                           |
| `@voloux/ui/cli`        | Programmatic CLI entrypoints (`runVolouxCli` and individual command runners)                                                                                     |
| `@voloux/ui/<domain>`   | 12 domain barrels: `layout`, `typography`, `actions`, `forms`, `selection`, `temporal`, `navigation`, `overlays`, `feedback`, `collections`, `media`, `surfaces` |

_Source: `packages/ui/package.json`._

## `voloux-ui` CLI Commands

| Command                                                     | Purpose                                                                                                                     |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `voloux-ui init [--preset <name>] [--out <path>] [--force]` | Writes a starter `voloux.config.json` (defaults to `liquid-glass`); refuses to overwrite an existing file without `--force` |
| `voloux-ui validate [path]`                                 | Validates a configuration file against the Voloux v1.0 schema                                                               |
| `voloux-ui compile [path] [--tailwind] [--out-dir <dir>]`   | Compiles `voloux.css`, `voloux.tokens.native.ts`, `voloux.schema.json`, and optional `voloux.tailwind.css`                  |
| `voloux-ui audit-contrast [path]`                           | Audits WCAG and APCA contrast ratios across light and dark token ramps                                                      |

Every command exits with code `1` and a readable message on stderr when the configuration file is missing, is not valid JSON, or violates the schema (each issue is listed with its JSON Pointer path). Flags accept both `--flag value` and `--flag=value`.

_Source: `packages/ui/src/cli/utils/run-voloux-cli.ts` and `packages/ui/src/cli/commands/*.ts`._

## Documentation

Read the full documentation set in the repository:

- [UI Documentation Index](../../docs/ui/README.md)
- [Configuration Reference](../../docs/ui/configuration-reference.md)
- [Presets and Recipes](../../docs/ui/presets-and-recipes.md)
- [Usage and Patterns](../../docs/ui/usage-and-patterns.md)

## License

MIT. See [LICENSE](../../LICENSE).
