# `useScrubDrag`

Converts horizontal pointer drags into fine or coarse numeric scrubbing deltas with modifier multipliers. Exported from `@voloux/ui`.

## Usage

```tsx
import { useState } from "react";

import { useScrubDrag } from "@voloux/ui";
import { Box } from "@voloux/ui/primitives";

/** A label that changes its number when it is dragged to the side. */
export function Example() {
  const [opacity, setOpacity] = useState(50);
  const { handlers } = useScrubDrag({
    max: 100,
    min: 0,
    onValueChange: setOpacity,
    value: opacity,
  });
  return (
    <Box
      onPointerCancel={handlers.onPointerCancel}
      onPointerDown={handlers.onPointerDown}
      onPointerMove={handlers.onPointerMove}
      onPointerUp={handlers.onPointerUp}
      style={{ cursor: "ew-resize" }}
    >
      Opacity {opacity}%
    </Box>
  );
}
```

## Parameters and Return Value

| Parameter    | Type               | Default  | Description                               |
| ------------ | ------------------ | -------- | ----------------------------------------- |
| `options`    | `ScrubDragOptions` | Required | Configuration options object for the hook |
| Return value | `ScrubDragResult`  | None     | Value returned by `useScrubDrag`          |

_Source: `packages/ui/src/hooks/use-scrub-drag/use_scrub_drag.ts`._

## Responsibilities

- **Configuration integration:** Reads `config.interaction.scrubbing` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
