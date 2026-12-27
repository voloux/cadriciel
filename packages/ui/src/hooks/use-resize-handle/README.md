# `useResizeHandle`

Drives pointer and keyboard panel resizing with grid snapping, double-click reset, and dimension readouts. Exported from `@voloux/ui`.

## Usage

```tsx
import { useState } from "react";

import { useResizeHandle } from "@voloux/ui";
import { Box } from "@voloux/ui/primitives";

export function Example() {
  const [width, setWidth] = useState(240);
  const { handlers } = useResizeHandle({
    defaultSize: 240,
    maxSize: 480,
    minSize: 160,
    onSizeChange: setWidth,
    orientation: "horizontal",
    size: width,
  });
  return (
    <Box style={{ display: "flex" }}>
      <Box style={{ width }}>Folders</Box>
      <Box
        ariaLabel="Width of the folders"
        ariaOrientation="vertical"
        ariaValueMax={480}
        ariaValueMin={160}
        ariaValueNow={width}
        onKeyDown={handlers.onKeyDown}
        onPointerCancel={handlers.onPointerCancel}
        onPointerDown={handlers.onPointerDown}
        onPointerMove={handlers.onPointerMove}
        onPointerUp={handlers.onPointerUp}
        role="separator"
        style={{ cursor: "col-resize", width: 8 }}
        tabIndex={0}
      />
      <Box style={{ flex: 1 }}>Messages</Box>
    </Box>
  );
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
