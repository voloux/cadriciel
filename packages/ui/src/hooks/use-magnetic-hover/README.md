# `useMagneticHover`

Computes subtle pointer-tracking translation offsets bounded by `config.interaction.hover.magnetism`. Internal hook located at `packages/ui/src/hooks/use-magnetic-hover`.

## Usage

```tsx
import { useMagneticHover } from "./index.js";

export function Example() {
  const result = useMagneticHover(0, true, true);
  return <pre>{String(result !== undefined)}</pre>;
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
