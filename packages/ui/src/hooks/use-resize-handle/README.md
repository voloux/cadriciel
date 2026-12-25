# `useResizeHandle`

Drives pointer and keyboard panel resizing with grid snapping, double-click reset, and dimension readouts. Exported from `@voloux/ui`.

## Usage

```tsx
import { useResizeHandle } from "@voloux/ui";

export function Example() {
  const result = useResizeHandle({
    orientation: "horizontal",
    size: 280,
    defaultSize: 280,
    minSize: 180,
    maxSize: 480,
    onSizeChange: () => {},
  });
  return <pre>{String(result !== undefined)}</pre>;
}
```

## Parameters and Return Value

| Parameter    | Type                  | Default  | Description                               |
| ------------ | --------------------- | -------- | ----------------------------------------- |
| `options`    | `ResizeHandleOptions` | Required | Configuration options object for the hook |
| Return value | `ResizeHandleResult`  | None     | Value returned by `useResizeHandle`       |

_Source: `packages/ui/src/hooks/use-resize-handle/use_resize_handle.ts`._

## Responsibilities

- **Configuration integration:** Reads `config.interaction.resizing`, `config.layout.direction` from the active `VolouxProvider` context. `options.direction` replaces the direction for layouts that keep their own, such as code.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
