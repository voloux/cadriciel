# `useAnimationPaused`

Tracks element visibility via `IntersectionObserver` to pause offscreen `CSS` animations when configured. Exported from `@voloux/ui/motion`.

## Usage

```tsx
import { useRef } from "react";

import { useAnimationPaused } from "@voloux/ui/motion";

export function Example() {
  const ref = useRef<HTMLDivElement>(null);
  // True while the element is out of sight or the page lies in the background.
  const isPaused = useAnimationPaused(ref);
  return (
    <div
      ref={ref}
      style={{
        animation: "drift 6s linear infinite",
        animationPlayState: isPaused ? "paused" : "running",
      }}
    />
  );
}
```

## Parameters and Return Value

| Parameter    | Type                         | Default     | Description                                                  |
| ------------ | ---------------------------- | ----------- | ------------------------------------------------------------ |
| `ref`        | `RefObject<unknown> \| null` | `undefined` | Element reference observed by the hook                       |
| `enabled`    | `unknown`                    | `true`      | Activates or suspends hook listeners and timers when toggled |
| Return value | `boolean`                    | None        | Value returned by `useAnimationPaused`                       |

_Source: `packages/ui/src/motion/hooks/use-animation-paused/use_animation_paused.web.ts`._

## Responsibilities

- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
