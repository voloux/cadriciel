# `VectorCanvas`

`VectorCanvas` renders a cross-platform low-level primitive for `@voloux/ui`. Exported from `@voloux/ui/primitives`.

## Usage

```tsx
import { VectorCanvas } from "@voloux/ui/primitives";

export function Example() {
  return <VectorCanvas width={1} height={1} paths={[]} />;
}
```

## Props

| Name         | Type                           | Default     | Description                                                      |
| ------------ | ------------------------------ | ----------- | ---------------------------------------------------------------- |
| `width`      | `number`                       | Required    | Configures width behavior                                        |
| `height`     | `number`                       | Required    | Configures height behavior                                       |
| `viewBox`    | `string`                       | `undefined` | Configures view box behavior                                     |
| `paths`      | `readonly VectorPathCommand[]` | Required    | Configures paths behavior                                        |
| `role`       | `string`                       | `undefined` | Explicit `ARIA` role override for the root element               |
| `ariaLabel`  | `string`                       | `undefined` | Accessible label exposed to assistive technologies               |
| `ariaHidden` | `boolean`                      | `undefined` | Hides decorative content from the accessibility tree when `true` |
| `testId`     | `string`                       | `undefined` | Stable `data-testid` selector for automated tests                |
| `style`      | `PrimitiveStyle`               | `undefined` | Inline style overrides merged onto the root element              |

_Source: `packages/ui/src/primitives/components/vector-canvas/types/vector_canvas_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `VectorCanvasModel` and behavior in `VectorCanvasController` under unidirectional `MVC` layer rules.
- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
- **Drawing on React Native:** Delegates to the adapter of `VectorRendererAdapterContext`, which receives the size, the view box, and paths with plain colors, and only draws them. `VectorCanvas` applies `style`, `ariaLabel`, and animations around the drawing. A shape without a `fill` arrives with `fill: "none"`, because `react-native-svg` fills it with black otherwise.
