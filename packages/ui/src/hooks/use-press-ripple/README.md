# `usePressRipple`

Spawns cursor-origin press ripple waves respecting press effect configuration and reduced motion. Internal hook located at `packages/ui/src/hooks/use-press-ripple`.

## Usage

```tsx
import { usePressRipple } from "./index.js";

export function Example() {
  const result = usePressRipple(true, true);
  return <pre>{String(result !== undefined)}</pre>;
}
```

## Parameters and Return Value

| Parameter       | Type                | Default  | Description                                                  |
| --------------- | ------------------- | -------- | ------------------------------------------------------------ |
| `enabled`       | `boolean`           | Required | Activates or suspends hook listeners and timers when toggled |
| `reducedMotion` | `boolean`           | Required | Bypasses animations and snaps values when `true`             |
| Return value    | `PressRippleResult` | None     | Value returned by `usePressRipple`                           |

_Source: `packages/ui/src/hooks/use-press-ripple/use_press_ripple.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
