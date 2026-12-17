# `usePressMotion`

Computes spring press scale, opacity, and hover lift transforms for interactive surfaces. Exported from `@voloux/ui/motion`.

## Usage

```tsx
import { usePressMotion } from "@voloux/ui/motion";

export function Example() {
  const result = usePressMotion({
    pressed: false,
    hovered: false,
    disabled: false,
    pressScale: 0.97,
    pressOpacity: 0.95,
    hoverLift: 2,
    reducedMotion: false,
  });
  return <pre>{String(result !== undefined)}</pre>;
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
