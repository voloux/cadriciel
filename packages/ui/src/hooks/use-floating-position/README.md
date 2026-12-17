# `useFloatingPosition`

Computes collision-aware floating coordinates, `CSS` variables, anchor styles, and preserved exit coordinates during overlay close transitions. Internal hook located at `packages/ui/src/hooks/use-floating-position`.

## Usage

```tsx
import { useFloatingPosition } from "./index.js";

export function Example() {
  const result = useFloatingPosition({
    open: true,
    anchorRect: { x: 0, y: 0, width: 120, height: 40 },
    floatingRect: { x: 0, y: 0, width: 200, height: 120 },
    placement: "bottom",
  });
  return <pre>{String(result !== undefined)}</pre>;
}
```

## Parameters and Return Value

| Parameter    | Type                          | Default  | Description                               |
| ------------ | ----------------------------- | -------- | ----------------------------------------- |
| `options`    | `FloatingPositionHookOptions` | Required | Configuration options object for the hook |
| Return value | `FloatingPositionHookResult`  | None     | Value returned by `useFloatingPosition`   |

_Source: `packages/ui/src/hooks/use-floating-position/use_floating_position.ts`._

## Responsibilities

- **Configuration integration:** Reads `config.layout.anchorPositioning` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
