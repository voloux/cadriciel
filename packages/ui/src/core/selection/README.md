# Core Module: `Selection`

Manages unified single, multiple, Shift-range, and select-all collection selection while skipping disabled keys. Exported from `@voloux/ui/core`.

## Usage

```ts
import { SelectionController, SelectionModel } from "@voloux/ui/core";
```

## Public Exports

| Export                | Category   |
| --------------------- | ---------- |
| `SelectionController` | Controller |
| `SelectionModel`      | Model      |

_Source: `packages/ui/src/core/selection/index.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `SelectionModel` and behavior in `SelectionController` under unidirectional `MVC` layer rules.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
