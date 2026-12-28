# `useLongPress`

Tracks pointer press duration and movement slop to trigger long-press callbacks with progress feedback. Exported from `@voloux/ui`.

## Usage

```tsx
import { useLongPress } from "@voloux/ui";
import { Box } from "@voloux/ui/primitives";

export function Example({ onOptions }: { readonly onOptions: () => void }) {
  const { handlers, isPressing } = useLongPress({ delayMs: 500, onLongPress: onOptions });
  return (
    <Box
      holdsTouch={false}
      onPointerCancel={handlers.onPointerCancel}
      onPointerDown={handlers.onPointerDown}
      onPointerLeave={handlers.onPointerLeave}
      onPointerMove={handlers.onPointerMove}
      onPointerUp={handlers.onPointerUp}
      style={{ opacity: isPressing ? 0.7 : 1 }}
    >
      Hold for options
    </Box>
  );
}
```

## Parameters and Return Value

| Parameter    | Type               | Default  | Description                               |
| ------------ | ------------------ | -------- | ----------------------------------------- |
| `options`    | `LongPressOptions` | Required | Configuration options object for the hook |
| Return value | `LongPressResult`  | None     | Value returned by `useLongPress`          |

_Source: `packages/ui/src/hooks/use-long-press/use_long_press.ts`._

## Responsibilities

- **Text under the finger:** Phones select text when a finger is held on it. `holdsTouch={false}` on the `Box` keeps them from it, and from opening the menu of a link or an image.
- **Configuration integration:** Reads `config.interaction.gestures` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
