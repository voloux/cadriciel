# Core Module: `Range`

Computes clamped scalar and dual-thumb range values, step snapping, and percentage projections. Exported from `@voloux/ui/core`.

## Usage

```ts
import { RangeController, RangeModel } from "@voloux/ui/core";
```

## Public Exports

| Export            | Category   |
| ----------------- | ---------- |
| `RangeController` | Controller |
| `RangeModel`      | Model      |

_Source: `packages/ui/src/core/range/index.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `RangeModel` and behavior in `RangeController` under unidirectional `MVC` layer rules.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
