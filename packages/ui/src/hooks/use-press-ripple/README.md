# `usePressRipple`

Spawns cursor-origin press ripple waves respecting press effect configuration and reduced motion. Internal hook located at `packages/ui/src/hooks/use-press-ripple`.

## Usage

```tsx
import { useReducedMotion } from "@voloux/ui/motion";

import { usePressRipple } from "./index.js";

export function Example() {
  const { ripples, triggerRipple } = usePressRipple(true, useReducedMotion());
  return (
    <button
      onPointerDown={triggerRipple}
      style={{ overflow: "hidden", position: "relative" }}
      type="button"
    >
      Press me
      {ripples.map(({ id, size, x, y }) => (
        <span
          aria-hidden
          key={id}
          style={{
            background: "currentcolor",
            borderRadius: "50%",
            height: size,
            left: x,
            opacity: 0.12,
            position: "absolute",
            top: y,
            width: size,
          }}
        />
      ))}
    </button>
  );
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
