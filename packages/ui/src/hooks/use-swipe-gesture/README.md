# `useSwipeGesture`

Recognizes directional swipe distance and velocity with rubber-band resistance for dismissible rows and sheets. Exported from `@voloux/ui`.

## Usage

```tsx
import { useSwipeGesture } from "@voloux/ui";
import { Box } from "@voloux/ui/primitives";

export function DismissibleNote({ onDismiss }: { readonly onDismiss: () => void }) {
  const swipe = useSwipeGesture({ axis: "horizontal", onSwipeCommit: onDismiss });
  return (
    <Box
      {...swipe.handlers}
      style={{ touchAction: swipe.touchAction, transform: `translateX(${swipe.offsetPx}px)` }}
      swipeDirections={swipe.swipeDirections}
    >
      Swipe me away
    </Box>
  );
}
```

Pass on `touchAction` and `swipeDirections` as well as the handlers. Without them a browser takes a finger's drag for scrolling and cancels the swipe.

## Parameters and Return Value

| Parameter    | Type                  | Default  | Description                               |
| ------------ | --------------------- | -------- | ----------------------------------------- |
| `options`    | `SwipeGestureOptions` | Required | Configuration options object for the hook |
| Return value | `SwipeGestureResult`  | None     | Value returned by `useSwipeGesture`       |

_Source: `packages/ui/src/hooks/use-swipe-gesture/use_swipe_gesture.ts`._

## Responsibilities

- **Nested gestures:** Leaves a drag to a control inside of the element that handles it along the same axis, such as a slider or another swipeable row, and to text that the mouse selects.
- **Configuration integration:** Reads `config.interaction.gestures`, `config.layout.direction` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
