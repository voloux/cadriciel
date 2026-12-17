# `useLongPress`

Tracks pointer press duration and movement slop to trigger long-press callbacks with progress feedback. Exported from `@voloux/ui`.

## Usage

```tsx
import { useLongPress } from "@voloux/ui";

export function Example() {
  const result = useLongPress({ onLongPress: () => {} });
  return <pre>{String(result !== undefined)}</pre>;
}
```

## Parameters and Return Value

| Parameter    | Type               | Default  | Description                               |
| ------------ | ------------------ | -------- | ----------------------------------------- |
| `options`    | `LongPressOptions` | Required | Configuration options object for the hook |
| Return value | `LongPressResult`  | None     | Value returned by `useLongPress`          |

_Source: `packages/ui/src/hooks/use-long-press/use_long_press.ts`._

## Responsibilities

- **Configuration integration:** Reads `config.interaction.gestures` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
