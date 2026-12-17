# `@voloux/ui` CLI Subsystem

Implements the programmatic and executable `voloux-ui` `CLI` (`init`, `validate`, `compile`, and `audit-contrast`) under strict `MVC` separation. Entrypoint: `@voloux/ui/cli`.

## Usage

```ts
import {
  AuditContrastCommandController,
  BaseCliCommandController,
  CliArgsModel,
  CliOutputView,
} from "@voloux/ui/cli";
```

## Exports and Scope

| Item                             | Role               |
| -------------------------------- | ------------------ |
| `AuditContrastCommandController` | Controller         |
| `BaseCliCommandController`       | Controller         |
| `CliArgsModel`                   | Model              |
| `CliOutputView`                  | View               |
| `CompileCommandController`       | Controller         |
| `ConfigFileLoader`               | Component or class |
| `InitCommandController`          | Controller         |
| `ValidateCommandController`      | Controller         |
| `VolouxCliController`            | Controller         |

_Source: `packages/ui/src/cli/index.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `CliArgsModel`, behavior in `AuditContrastCommandController`, `BaseCliCommandController`, `CompileCommandController`, `InitCommandController`, `ValidateCommandController`, `VolouxCliController`, and output serialization in `CliOutputView` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.color.contrast` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
