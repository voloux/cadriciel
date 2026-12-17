# Core Module: `TooltipGroup`

Coordinates shared tooltip warmup delays and instant cooldown handoffs across adjacent triggers. Exported from `@voloux/ui/core`.

## Usage

```ts
import { TooltipGroupController, TooltipGroupModel } from "@voloux/ui/core";
```

## Public Exports

| Export                   | Category   |
| ------------------------ | ---------- |
| `TooltipGroupController` | Controller |
| `TooltipGroupModel`      | Model      |

_Source: `packages/ui/src/core/tooltip-group/index.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `TooltipGroupModel` and behavior in `TooltipGroupController` under unidirectional `MVC` layer rules.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
