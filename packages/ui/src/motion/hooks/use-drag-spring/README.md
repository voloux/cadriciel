# `useDragSpring`

Couples pointer drag offsets with damped spring settle physics and rubber-band bounds. Exported from `@voloux/ui/motion`.

## Usage

```tsx
import { useDragSpring } from "@voloux/ui/motion";

export function Example() {
  const result = useDragSpring({ axis: "y" });
  return <pre>{String(result !== undefined)}</pre>;
}
```

## Parameters and Return Value

| Parameter    | Type                | Default  | Description                               |
| ------------ | ------------------- | -------- | ----------------------------------------- |
| `options`    | `DragSpringOptions` | Required | Configuration options object for the hook |
| Return value | `DragSpringResult`  | None     | Value returned by `useDragSpring`         |

_Source: `packages/ui/src/motion/hooks/use-drag-spring/use_drag_spring.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
