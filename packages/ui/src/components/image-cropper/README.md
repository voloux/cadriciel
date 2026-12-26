# `ImageCropper`

`ImageCropper` renders an interactive image framing control supporting aspect-ratio presets, circular avatar masks, zoom, rotation, and fine straightening. Exported from `@voloux/ui` and `@voloux/ui/media`.

## Usage

```tsx
import { ImageCropper } from "@voloux/ui/media";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <ImageCropper src="https://example.com/media.png" alt="Preview image" />
    </VolouxProvider>
  );
}
```

## Props

| Name              | Type                               | Default     | Description                                                              |
| ----------------- | ---------------------------------- | ----------- | ------------------------------------------------------------------------ |
| `src`             | `string`                           | Required    | Source URL for media or avatar imagery                                   |
| `alt`             | `string`                           | Required    | Alternative text describing the image for screen readers                 |
| `aspectRatio`     | `number`                           | `1`         | Width of the stage divided by its height                                 |
| `circularMask`    | `boolean`                          | `false`     | Shows a round crop, such as for avatars                                  |
| `zoom`            | `number`                           | `undefined` | Controlled zoom. At `1` the picture just covers the stage                |
| `rotation`        | `number`                           | `undefined` | Controlled quarter turns in degrees                                      |
| `straightenAngle` | `number`                           | `undefined` | Controlled fine angle in degrees, from `-45` to `45`                     |
| `minZoom`         | `number`                           | `1`         | Smallest zoom. Below `1` the crop can have empty edges                   |
| `maxZoom`         | `number`                           | `3`         | Largest zoom, unless a turned picture needs more                         |
| `onCropChange`    | `((crop: ImageCropValue) => void)` | `undefined` | Callback invoked whenever the crop changes                               |
| `ariaLabel`       | `string`                           | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`              | `string`                           | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`          | `string`                           | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`           | `PrimitiveStyle`                   | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`             | `Ref<unknown>`                     | `undefined` | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/image-cropper/types/image_cropper_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ImageCropperModel`, behavior in `ImageCropperController`, and style resolution in `ImageCropperStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.focusRing`, `config.interaction.gestures`, `config.interaction.resizing`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Crop values:** The picture covers the stage around its middle. It is moved by `offsetX` and `offsetY`, in pixels of the `stage` whose size is reported with them, made larger by `zoom`, and turned by `rotation` plus `straightenAngle`. `frame` is the crop itself, as parts of the stage from 0 to 1.
- **Coverage:** Every part of the picture can be moved into the crop. A turned picture becomes as large as it has to be to cover the stage, and as small as before when it is turned back. If a new angle, limit, or stage size changes the crop, `onCropChange` reports it once.
- **Gestures:** Pinches, the wheel, and double taps zoom around their place, which stays under the fingers or the mouse pointer.
- **Accessibility and keyboard support:** Automatically exposes `role="application"`, `role="region"`, `role="slider"`, `role="status"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
