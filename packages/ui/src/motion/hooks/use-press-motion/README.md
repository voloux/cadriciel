# `usePressMotion`

Computes spring press scale, opacity, and hover lift transforms for interactive surfaces. Exported from `@voloux/ui/motion`.

## Usage

```tsx
import { useState } from "react";

import { usePressMotion } from "@voloux/ui/motion";

export function Example() {
  const [isPressed, setIsPressed] = useState(false);
  const { opacity, scale, translateY } = usePressMotion({ pressed: isPressed });
  return (
    <button
      onPointerCancel={() => {
        setIsPressed(false);
      }}
      onPointerDown={() => {
        setIsPressed(true);
      }}
      onPointerUp={() => {
        setIsPressed(false);
      }}
      style={{ opacity, transform: `translateY(${String(translateY)}px) scale(${String(scale)})` }}
      type="button"
    >
      Like
    </button>
  );
}
```

## Parameters and Return Value

| Parameter    | Type                 | Default  | Description                               |
| ------------ | -------------------- | -------- | ----------------------------------------- |
| `options`    | `PressMotionOptions` | Required | Configuration options object for the hook |
| Return value | `PressMotionResult`  | None     | Value returned by `usePressMotion`        |

_Source: `packages/ui/src/motion/hooks/use-press-motion/use_press_motion.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
