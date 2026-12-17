# `LandmarkPrimitive`

`LandmarkPrimitive` renders a cross-platform low-level primitive for `@voloux/ui`. Exported from `@voloux/ui/primitives`.

## Usage

```tsx
import { LandmarkPrimitive } from "@voloux/ui/primitives";

export function Example() {
  return <LandmarkPrimitive>Content</LandmarkPrimitive>;
}
```

## Props

| Name             | Type                                                 | Default     | Description                                                              |
| ---------------- | ---------------------------------------------------- | ----------- | ------------------------------------------------------------------------ |
| `as`             | `"main" \| "nav" \| "header" \| "footer" \| "aside"` | `"main"`    | Semantic host element tag rendered on web platforms                      |
| `ref`            | `Ref<unknown>`                                       | `undefined` | Forwarded reference to the underlying host element                       |
| `id`             | `string`                                             | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `ariaLabel`      | `string`                                             | `undefined` | Accessible label exposed to assistive technologies                       |
| `ariaLabelledBy` | `string`                                             | `undefined` | Identifier of the element that labels this control                       |
| `className`      | `string`                                             | `undefined` | Optional CSS class name forwarded on web renderers                       |
| `testId`         | `string`                                             | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`          | `PrimitiveStyle`                                     | `undefined` | Inline style overrides merged onto the root element                      |
| `children`       | `ReactNode`                                          | `undefined` | Nested content rendered inside the component                             |

_Source: `packages/ui/src/primitives/components/landmark-primitive/types/landmark_primitive_props.ts`._

## Responsibilities

- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
