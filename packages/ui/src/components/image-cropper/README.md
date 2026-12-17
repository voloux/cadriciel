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
| `aspectRatio`     | `number`                           | `undefined` | Configures aspect ratio behavior                                         |
| `circularMask`    | `boolean`                          | `undefined` | Configures circular mask behavior                                        |
| `zoom`            | `number`                           | `undefined` | Configures zoom behavior                                                 |
| `rotation`        | `number`                           | `undefined` | Configures rotation behavior                                             |
| `straightenAngle` | `number`                           | `undefined` | Configures straighten angle behavior                                     |
| `minZoom`         | `number`                           | `undefined` | Configures min zoom behavior                                             |
| `maxZoom`         | `number`                           | `undefined` | Configures max zoom behavior                                             |
| `onCropChange`    | `((crop: ImageCropValue) => void)` | `undefined` | Callback invoked on crop change                                          |
| `ariaLabel`       | `string`                           | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`              | `string`                           | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`          | `string`                           | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`           | `PrimitiveStyle`                   | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`             | `Ref<unknown>`                     | `undefined` | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/image-cropper/types/image_cropper_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ImageCropperModel`, behavior in `ImageCropperController`, and style resolution in `ImageCropperStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.focusRing`, `config.interaction.resizing`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="application"`, `role="region"`, `role="slider"`, `role="status"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
