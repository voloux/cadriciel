# `useSwipeGesture`

Recognizes directional swipe distance and velocity with rubber-band resistance for dismissible rows and sheets. Exported from `@voloux/ui`.

## Usage

```tsx
import { useSwipeGesture } from "@voloux/ui";

export function Example() {
  const result = useSwipeGesture({ axis: "horizontal", onSwipeCommit: () => {} });
  return <pre>{String(result !== undefined)}</pre>;
}
```

## Parameters and Return Value

| Parameter    | Type                  | Default  | Description                               |
| ------------ | --------------------- | -------- | ----------------------------------------- |
| `options`    | `SwipeGestureOptions` | Required | Configuration options object for the hook |
| Return value | `SwipeGestureResult`  | None     | Value returned by `useSwipeGesture`       |

_Source: `packages/ui/src/hooks/use-swipe-gesture/use_swipe_gesture.ts`._

## Responsibilities

- **Configuration integration:** Reads `config.interaction.gestures`, `config.layout.direction` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
