# `useDragSpring`

Couples pointer drag offsets with damped spring settle physics and rubber-band bounds. Exported from `@voloux/ui/motion`.

## Usage

```tsx
import { useRef, useState } from "react";

import { useDragSpring } from "@voloux/ui/motion";

/** A card that follows the pointer and springs back when it is let go. */
export function Example() {
  const [offset, setOffset] = useState(0);
  const startX = useRef<number | null>(null);
  const spring = useDragSpring({ onUpdate: setOffset });
  const release = (): void => {
    startX.current = null;
    spring.release(0);
  };
  return (
    <div
      onPointerCancel={release}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        startX.current = event.clientX - offset;
        spring.start(offset);
      }}
      onPointerMove={(event) => {
        if (startX.current !== null) {
          spring.move(event.clientX - startX.current, event.timeStamp);
        }
      }}
      onPointerUp={release}
      style={{ touchAction: "pan-y", transform: `translateX(${String(offset)}px)` }}
    >
      Drag me
    </div>
  );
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
