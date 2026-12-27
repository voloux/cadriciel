# `useMagneticHover`

Computes subtle pointer-tracking translation offsets bounded by `config.interaction.hover.magnetism`. Internal hook located at `packages/ui/src/hooks/use-magnetic-hover`.

## Usage

```tsx
import { useReducedMotion } from "@voloux/ui/motion";
import { Box } from "@voloux/ui/primitives";
import { useVolouxConfig } from "@voloux/ui/surface";

import { useMagneticHover } from "./index.js";

export function Example() {
  const { magnetism } = useVolouxConfig().interaction.hover;
  const hover = useMagneticHover(magnetism, false, useReducedMotion());
  return (
    <Box
      onPointerLeave={hover.onPointerLeave}
      onPointerMove={hover.onPointerMove}
      style={{ transform: `translate(${String(hover.offsetX)}px, ${String(hover.offsetY)}px)` }}
    >
      Follows the pointer a little
    </Box>
  );
}
```

## Parameters and Return Value

| Parameter       | Type                  | Default  | Description                                            |
| --------------- | --------------------- | -------- | ------------------------------------------------------ |
| `magnetism`     | `number`              | Required | Pointer attraction strength factor between `0` and `1` |
| `disabled`      | `boolean`             | Required | Disables hook behavior when `true`                     |
| `reducedMotion` | `boolean`             | Required | Bypasses animations and snaps values when `true`       |
| Return value    | `MagneticHoverResult` | None     | Value returned by `useMagneticHover`                   |

_Source: `packages/ui/src/hooks/use-magnetic-hover/use_magnetic_hover.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
