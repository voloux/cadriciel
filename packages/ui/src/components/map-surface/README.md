# `MapSurface`

`MapSurface` renders an interactive coordinate map viewport with zoom controls, selectable location markers, cluster badges, and accessible marker announcements. Exported from `@voloux/ui` and `@voloux/ui/media`.

## Usage

```tsx
import { MapSurface } from "@voloux/ui/media";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <MapSurface center={{ lat: 37.7749, lng: -122.4194 }} zoom={11} />
    </VolouxProvider>
  );
}
```

## Props

| Name               | Type                                   | Default     | Description                                                              |
| ------------------ | -------------------------------------- | ----------- | ------------------------------------------------------------------------ |
| `center`           | `MapCoordinate`                        | Required    | Configures center behavior                                               |
| `zoom`             | `number`                               | `undefined` | Configures zoom behavior                                                 |
| `minZoom`          | `number`                               | `undefined` | Configures min zoom behavior                                             |
| `maxZoom`          | `number`                               | `undefined` | Configures max zoom behavior                                             |
| `markers`          | `readonly MapMarker[]`                 | `undefined` | Configures markers behavior                                              |
| `selectedMarkerId` | `string \| null`                       | `undefined` | Marker shown as selected, or `null` for none                             |
| `onSelectMarker`   | `((markerId: string \| null) => void)` | `undefined` | Callback invoked on select marker                                        |
| `onZoomChange`     | `((zoom: number) => void)`             | `undefined` | Callback invoked on zoom change                                          |
| `onCenterChange`   | `((center: MapCoordinate) => void)`    | `undefined` | Callback invoked on center change                                        |
| `width`            | `number`                               | `undefined` | Width where there is room; the map otherwise fills its container         |
| `height`           | `number`                               | `undefined` | Height of the map in pixels                                              |
| `ariaLabel`        | `string`                               | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`               | `string`                               | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`           | `string`                               | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`            | `PrimitiveStyle`                       | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`              | `Ref<unknown>`                         | `undefined` | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/map-surface/types/map_surface_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `MapSurfaceModel`, behavior in `MapSurfaceController`, and style resolution in `MapSurfaceStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.focusRing`, `config.interaction.gestures`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Gestures:** The map is dragged with a finger or the mouse, and zoomed with two fingers, a double tap, or the wheel, always around the place of the gesture and in whole levels. The wheel with `Ctrl` and trackpad pinches stay with the page zoom of the browser.
- **Accessibility and keyboard support:** Automatically exposes `role="application"`, `role="region"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
