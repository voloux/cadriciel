# `Image`

`Image` renders a responsive media container with aspect-ratio locking, object-fit control, placeholder surfaces, custom error fallbacks, and optional press interaction. Exported from `@voloux/ui` and `@voloux/ui/media`.

## Usage

```tsx
import { Image } from "@voloux/ui/media";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Image src="https://example.com/media.png" alt="Preview image" />
    </VolouxProvider>
  );
}
```

## Props

| Name               | Type                | Default     | Description                                                                 |
| ------------------ | ------------------- | ----------- | --------------------------------------------------------------------------- |
| `src`              | `string`            | Required    | Source URL for media or avatar imagery                                      |
| `alt`              | `string`            | Required    | Alternative text describing the image for screen readers                    |
| `aspectRatio`      | `number \| string`  | `undefined` | Configures aspect ratio behavior                                            |
| `fit`              | `ImageFit`          | `undefined` | Configures fit behavior                                                     |
| `width`            | `number \| string`  | `undefined` | Configures width behavior                                                   |
| `height`           | `number \| string`  | `undefined` | Configures height behavior                                                  |
| `placeholderColor` | `string`            | `undefined` | Configures placeholder color behavior                                       |
| `radius`           | `number`            | `undefined` | Corner radius override in pixels or radius token key                        |
| `fallback`         | `ReactNode`         | `undefined` | Configures fallback behavior                                                |
| `loading`          | `"lazy" \| "eager"` | `undefined` | Displays loading feedback and suppresses duplicate activation while pending |
| `decorative`       | `boolean`           | `undefined` | Configures decorative behavior                                              |
| `onPress`          | `(() => void)`      | `undefined` | Callback invoked on primary pointer click or keyboard activation            |
| `onLoad`           | `(() => void)`      | `undefined` | Callback invoked on load                                                    |
| `onError`          | `(() => void)`      | `undefined` | Callback invoked on error                                                   |
| `ariaLabel`        | `string`            | `undefined` | Accessible label exposed to assistive technologies                          |
| `id`               | `string`            | `undefined` | Explicit element identifier used for label association and DOM targeting    |
| `testId`           | `string`            | `undefined` | Stable `data-testid` selector for automated tests                           |
| `style`            | `PrimitiveStyle`    | `undefined` | Inline style overrides merged onto the root element                         |
| `ref`              | `Ref<unknown>`      | `undefined` | Forwarded reference to the underlying host element                          |

_Source: `packages/ui/src/components/image/types/image_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ImageModel`, behavior in `ImageController`, and style resolution in `ImageStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.focusRing`, `config.interaction.hover`, `config.interaction.press`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
