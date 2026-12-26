# `usePinchPanZoom`

Manages multi-touch pinch zoom, wheel zoom, double taps, and inertia-bounded pan transforms. Exported from `@voloux/ui`.

## Usage

```tsx
import { useState } from "react";

import { usePinchPanZoom } from "@voloux/ui";
import { Box } from "@voloux/ui/primitives";

export function ZoomablePlan() {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const { handlers } = usePinchPanZoom({
    zoom,
    minZoom: 1,
    maxZoom: 4,
    panX: pan.x,
    panY: pan.y,
    limitPan: ({ x, y }, nextZoom) => {
      const room = (400 * (nextZoom - 1)) / 2;
      return { x: Math.max(-room, Math.min(room, x)), y: Math.max(-room, Math.min(room, y)) };
    },
    onZoomChange: setZoom,
    onPanChange: (x, y) => {
      setPan({ x, y });
    },
  });

  return (
    <Box {...handlers} style={{ width: 400, height: 400, overflow: "hidden", touchAction: "none" }}>
      <Box
        style={{
          height: "100%",
          backgroundColor: "#DBEAFE",
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
        }}
      />
    </Box>
  );
}
```

## Parameters and Return Value

| Parameter    | Type                  | Default  | Description                               |
| ------------ | --------------------- | -------- | ----------------------------------------- |
| `options`    | `PinchPanZoomOptions` | Required | Configuration options object for the hook |
| Return value | `PinchPanZoomResult`  | None     | Value returned by `usePinchPanZoom`       |

_Source: `packages/ui/src/hooks/use-pinch-pan-zoom/use_pinch_pan_zoom.ts`._

## Responsibilities

- **Layout it expects:** The `handlers` stand on an element that stays in its place and has `touchAction: "none"`. The content inside is drawn with `translate(panX, panY) scale(zoom)` around its middle. What is under the fingers, or under the mouse pointer, then stays there while it zooms.
- **Limits:** `minZoom` and `maxZoom` bound the zoom. `limitPan` returns the nearest place that the content may have, so that nobody drags it out of sight. `snapZoom` rounds the zoom of a pinch for content with steps, such as the levels of a map.
- **Reports:** `onZoomChange` comes first, and `onPanChange` follows with the place and the zoom that it belongs to, which an app that keeps both may not have drawn yet.
- **Double taps:** Two quick taps or clicks at the same place zoom to 200% there, or back to 100%. A press that moves more than 6px, takes longer than `config.interaction.gestures.doubleTapWindowMs`, or is joined by a second finger is no tap. `onDoubleTap` replaces the zoom.
- **Wheel and trackpad:** The wheel zooms, and the pinch of a trackpad follows the fingers.
- **Configuration integration:** Reads `config.interaction.gestures` from the active `VolouxProvider` context: without `enabled` or `pinchZoom` the handlers do nothing, and `isEnabled` is `false`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render. Before React Native 0.82, where the place of an element is not known, content grows around its own middle.
