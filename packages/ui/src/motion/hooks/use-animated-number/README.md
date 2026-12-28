# `useAnimatedNumber`

Interpolates numeric values smoothly using the active spring solver while snapping instantly under reduced motion. Exported from `@voloux/ui/motion`.

## Usage

```tsx
import { useAnimatedNumber } from "@voloux/ui/motion";

export function Example({ total }: { readonly total: number }) {
  // Counts to the new total when it changes.
  const shown = useAnimatedNumber(total, { durationMs: 600 });
  return <strong>{Math.round(shown).toLocaleString()}</strong>;
}
```

## Parameters and Return Value

| Parameter    | Type                    | Default     | Description                                       |
| ------------ | ----------------------- | ----------- | ------------------------------------------------- |
| `target`     | `number`                | Required    | Target numeric or state value tracked by the hook |
| `options`    | `AnimatedNumberOptions` | `undefined` | Configuration options object for the hook         |
| Return value | `number`                | None        | Value returned by `useAnimatedNumber`             |

_Source: `packages/ui/src/motion/hooks/use-animated-number/use_animated_number.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
