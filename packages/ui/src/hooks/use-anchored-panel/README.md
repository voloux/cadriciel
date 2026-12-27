# `useAnchoredPanel`

Places a panel next to its anchor: on the side with enough room, no taller than that room, and inside the window. Internal hook located at `packages/ui/src/hooks/use-anchored-panel`.

## Usage

```tsx
import { useRef, useState } from "react";

import { Box, PressablePrimitive } from "@voloux/ui/primitives";

import { AnchoredPanel } from "../../shared/index.js";
import { useAnchoredPanel } from "./index.js";

export function Example() {
  const anchorRef = useRef<unknown>(null);
  const [open, setOpen] = useState(false);
  const position = useAnchoredPanel({ anchorRef, open, offset: 4, maxHeight: 280, zIndex: 1000 });
  return (
    <Box ref={anchorRef} style={{ position: "relative" }}>
      <PressablePrimitive
        onPress={() => {
          setOpen(!open);
        }}
      >
        Options
      </PressablePrimitive>
      {open ? (
        <AnchoredPanel position={position}>
          <Box style={{ maxHeight: position.maxHeight, overflowY: "auto" }}>Panel</Box>
        </AnchoredPanel>
      ) : null}
    </Box>
  );
}
```

## Parameters and Return Value

| Parameter           | Type                                        | Default         | Description                                                                   |
| ------------------- | ------------------------------------------- | --------------- | ----------------------------------------------------------------------------- |
| `options.anchorRef` | `RefObject<unknown>`                        | Required        | Positioned element that the panel is declared in and lined up with            |
| `options.open`      | `boolean`                                   | Required        | Whether the panel is open                                                     |
| `options.offset`    | `number`                                    | Required        | Gap between the anchor and the panel in pixels                                |
| `options.zIndex`    | `number`                                    | Required        | Stacking order where the browser has no top layer                             |
| `options.side`      | `"top" \| "bottom"`                         | `"bottom"`      | Side to open on as long as there is room                                      |
| `options.align`     | `"stretch" \| "start" \| "center" \| "end"` | `"stretch"`     | As wide as the anchor, or as wide as the content and lined up accordingly     |
| `options.direction` | `"ltr" \| "rtl"`                            | Of the provider | Writing direction that `align` follows                                        |
| `options.maxHeight` | `number`                                    | Unlimited       | Tallest the panel gets where the window has more room                         |
| `options.sheet`     | `boolean`                                   | `false`         | Shows the panel at the bottom edge of the window, for small touch screens     |
| `options.inert`     | `boolean`                                   | `false`         | Lets presses through, for a tooltip or during an exit animation               |
| Return value        | `AnchoredPanelPosition`                     | None            | Style, height limit, side, and transform origin of the panel, and `onMeasure` |

_Source: `packages/ui/src/hooks/use-anchored-panel/use_anchored_panel.ts`._

## Responsibilities

- **Positioning:** Opens to the other side when the preferred one is too low, limits the height to the room that is left, and moves a panel that is wider than its anchor back into the window. A list that gets shorter while the user types stays on its side.
- **Configuration integration:** Reads `config.layout.zIndex` and `config.layout.safeArea` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders the panel below its anchor until the anchor has been measured, without touching browser globals during initial render.
