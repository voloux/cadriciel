# `@voloux/ui` Config Subsystem

Defines the canonical `VolouxConfig` v1.0 schema, sixteen visual presets, deep-merge resolution, validation diagnostics, and JSON Schema Draft 2020-12 output. Entrypoint: `@voloux/ui/config`.

## Usage

```ts
import { ConfigController, ConfigModel, ConfigSchemaModel, configSchema } from "@voloux/ui/config";
```

## Exports and Scope

| Item                    | Role                |
| ----------------------- | ------------------- |
| `ColorInputParser`      | Utility             |
| `ConfigController`      | Controller          |
| `ConfigModel`           | Model               |
| `ConfigSchemaModel`     | Model               |
| `configSchema`          | Constant or utility |
| `defaultBreakpoints`    | Constant or utility |
| `defaultMotionProfiles` | Constant or utility |
| `defaultZIndex`         | Constant or utility |
| `presetDefinitions`     | Constant or utility |
| `validPresets`          | Constant or utility |

_Source: `packages/ui/src/config/index.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ConfigModel`, `ConfigSchemaModel`, behavior in `ConfigController`, and the notations of colors in `ColorInputParser` under unidirectional `MVC` layer rules.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
