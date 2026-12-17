# Core Module: `OverlayStack`

Coordinates z-order nesting, top-most dismissal ownership, and escape-key arbitration across concurrent overlays. Exported from `@voloux/ui/core`.

## Usage

```ts
import { OverlayStackController, OverlayStackModel } from "@voloux/ui/core";
```

## Public Exports

| Export                   | Category   |
| ------------------------ | ---------- |
| `OverlayStackController` | Controller |
| `OverlayStackModel`      | Model      |

_Source: `packages/ui/src/core/overlay-stack/index.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `OverlayStackModel` and behavior in `OverlayStackController` under unidirectional `MVC` layer rules.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
