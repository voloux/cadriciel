# `Lightbox`

`Lightbox` renders a fullscreen media gallery overlay with keyboard navigation, zoom controls, captions, and optional thumbnail strip. Exported from `@voloux/ui` and `@voloux/ui/overlays`.

## Usage

```tsx
import { Lightbox } from "@voloux/ui/overlays";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Lightbox items={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name              | Type                                                     | Default     | Description                                                              |
| ----------------- | -------------------------------------------------------- | ----------- | ------------------------------------------------------------------------ |
| `open`            | `boolean`                                                | `undefined` | Controlled open visibility state                                         |
| `defaultOpen`     | `boolean`                                                | `undefined` | Initial open state for uncontrolled usage                                |
| `onOpenChange`    | `((open: boolean, details?: OpenChangeDetails) => void)` | `undefined` | Callback invoked when open state changes, with `OpenChangeDetails`       |
| `items`           | `readonly LightboxItem[]`                                | Required    | Collection of data items rendered by the component                       |
| `initialIndex`    | `number`                                                 | `undefined` | Configures initial index behavior                                        |
| `index`           | `number`                                                 | `undefined` | Configures index behavior                                                |
| `onIndexChange`   | `((index: number) => void)`                              | `undefined` | Callback invoked on index change                                         |
| `minZoom`         | `number`                                                 | `undefined` | Configures min zoom behavior                                             |
| `maxZoom`         | `number`                                                 | `undefined` | Configures max zoom behavior                                             |
| `zoomStep`        | `number`                                                 | `undefined` | Configures zoom step behavior                                            |
| `showThumbnails`  | `boolean`                                                | `undefined` | Controls visibility of the thumbnails                                    |
| `closeOnBackdrop` | `boolean`                                                | `undefined` | Dismisses the overlay when the backdrop scrim is pressed                 |
| `initialFocusRef` | `RefObject<unknown>`                                     | `undefined` | Reference receiving focus immediately after the overlay opens            |
| `finalFocusRef`   | `RefObject<unknown>`                                     | `undefined` | Reference receiving focus restoration after the overlay closes           |
| `portalDisabled`  | `boolean`                                                | `undefined` | Renders overlay content inline instead of portaling to the document body |
| `ariaLabel`       | `string`                                                 | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`              | `string`                                                 | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`          | `string`                                                 | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`           | `PrimitiveStyle`                                         | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`             | `Ref<unknown>`                                           | `undefined` | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/lightbox/types/lightbox_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `LightboxModel` and behavior in `LightboxController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.sheet`, `config.interaction.gestures`, `config.layout.safeArea`, `config.layout.zIndex`, `config.motion.reducedMotion`, `config.typography.fontFamily` from the active `VolouxProvider` context.
- **Pictures:** Shows a picture in its own size or, where the window has less room, as large as it fits. An `SVG` file that has only a `viewBox` takes all of the room.
- **Gestures:** Swipes, pinches, drags, and taps work in the whole area around the picture. The place under the fingers or the mouse pointer stays there while zooming, and a zoomed picture is moved no further than its edges. A double tap zooms to 200% at its place, or back to 100%.
- **Accessibility and keyboard support:** Automatically exposes `role="dialog"`, `role="tab"`, `role="tablist"`. `ArrowLeft` and `ArrowRight` change the picture, `+` and `-` zoom, and `0` returns to 100%. `ArrowUp` and `ArrowDown` move a zoomed picture, as do `Shift+ArrowLeft` and `Shift+ArrowRight`. The thumbnails are one Tab stop, and the strip scrolls to keep the current one in sight.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
