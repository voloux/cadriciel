# Core Module: `Diagnostics`

Emits deduplicated development diagnostics for accessibility, configuration, and controlled-state misuse. Exported from `@voloux/ui/core`.

## Usage

```ts
import { DevDiagnosticsController } from "@voloux/ui/core";
```

## Public Exports

| Export                     | Category   |
| -------------------------- | ---------- |
| `DevDiagnosticsController` | Controller |

_Source: `packages/ui/src/core/diagnostics/index.ts`._

## Responsibilities

- **Architecture and state:** Separates behavior in `DevDiagnosticsController` under unidirectional `MVC` layer rules.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
