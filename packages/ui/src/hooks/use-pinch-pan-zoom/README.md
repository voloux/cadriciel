# `usePinchPanZoom`

Manages multi-touch pinch zoom, wheel zoom, and inertia-bounded pan transforms. Exported from `@voloux/ui`.

## Usage

```tsx
import { usePinchPanZoom } from "@voloux/ui";

export function Example() {
  const result = usePinchPanZoom({});
  return <pre>{String(result !== undefined)}</pre>;
}
```

## Parameters and Return Value

| Parameter    | Type                  | Default  | Description                               |
| ------------ | --------------------- | -------- | ----------------------------------------- |
| `options`    | `PinchPanZoomOptions` | Required | Configuration options object for the hook |
| Return value | `PinchPanZoomResult`  | None     | Value returned by `usePinchPanZoom`       |

_Source: `packages/ui/src/hooks/use-pinch-pan-zoom/use_pinch_pan_zoom.ts`._

## Responsibilities

- **Configuration integration:** Reads `config.interaction.gestures` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
