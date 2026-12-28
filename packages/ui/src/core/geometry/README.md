# Core Module: `Geometry`

Computes collision-aware floating panel placement, viewport edge flipping, arrow coordinates, and gesture physics math. Exported from `@voloux/ui/core`.

## Usage

```ts
import {
  FloatingPositionController,
  GesturePhysicsController,
  NodeBoundsReader,
  ViewportWindowController,
} from "@voloux/ui/core";
```

## Public Exports

| Export                       | Category   |
| ---------------------------- | ---------- |
| `FloatingPositionController` | Controller |
| `GesturePhysicsController`   | Controller |
| `ViewportWindowController`   | Controller |
| `NodeBoundsReader`           | Helper     |

_Source: `packages/ui/src/core/geometry/index.ts`._

## Responsibilities

- **Long lists:** `ViewportWindowController.createVirtualWindow` tells which rows are in view, and `resolveRevealOffset` how far to scroll until a row is.
- **Measuring:** `NodeBoundsReader.read(node)` tells where an element of a browser or a view of React Native is, in the coordinates of the pointer events there.
- **Architecture and state:** Separates behavior in `FloatingPositionController`, `GesturePhysicsController`, `ViewportWindowController` under unidirectional `MVC` layer rules.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
