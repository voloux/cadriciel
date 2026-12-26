# `MediaPrimitive`

`MediaPrimitive` renders a cross-platform low-level primitive for `@voloux/ui`. Exported from `@voloux/ui/primitives`.

## Usage

```tsx
import { MediaPrimitive } from "@voloux/ui/primitives";

export function Example() {
  return <MediaPrimitive src="https://example.com/media.png" alt="Preview image" />;
}
```

## Props

| Name         | Type                                                       | Default     | Description                                                                          |
| ------------ | ---------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------ |
| `src`        | `string`                                                   | Required    | Source URL for media or avatar imagery                                               |
| `alt`        | `string`                                                   | Required    | Alternative text describing the image for screen readers                             |
| `width`      | `number \| string`                                         | `undefined` | Configures width behavior                                                            |
| `height`     | `number \| string`                                         | `undefined` | Configures height behavior                                                           |
| `objectFit`  | `"cover" \| "contain" \| "fill" \| "none" \| "scale-down"` | `undefined` | Configures object fit behavior                                                       |
| `loading`    | `"lazy" \| "eager"`                                        | `undefined` | Displays loading feedback and suppresses duplicate activation while pending          |
| `decorative` | `boolean`                                                  | `undefined` | Configures decorative behavior                                                       |
| `testId`     | `string`                                                   | `undefined` | Stable `data-testid` selector for automated tests                                    |
| `style`      | `PrimitiveStyle`                                           | `undefined` | Inline style overrides merged onto the root element                                  |
| `onLoad`     | `((naturalSize: MediaNaturalSize \| null) => void)`        | `undefined` | Callback invoked once for each loaded `src` with the size of the file, if it has one |
| `onError`    | `(() => void)`                                             | `undefined` | Callback invoked once for each `src` that fails                                      |

_Source: `packages/ui/src/primitives/components/media-primitive/types/media_primitive_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `MediaPrimitiveModel` and behavior in `MediaPrimitiveController` under unidirectional `MVC` layer rules.
- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
