# Core Module: `Composition`

Provides event handler composition, ref merging, and React prop merging utilities without external runtime dependencies. Exported from `@voloux/ui/core`.

## Usage

```ts
import {
  composeEventHandlers,
  composeRefs,
  isComposingKeyEvent,
  mergeProps,
} from "@voloux/ui/core";
```

## Public Exports

| Export                 | Category |
| ---------------------- | -------- |
| `composeEventHandlers` | Utility  |
| `composeRefs`          | Utility  |
| `isComposingKeyEvent`  | Utility  |
| `mergeProps`           | Utility  |

_Source: `packages/ui/src/core/composition/index.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
