# `MeasuredView`

`MeasuredView` renders a cross-platform low-level primitive for `@voloux/ui`. Exported from `@voloux/ui/primitives`.

## Usage

```tsx
import { MeasuredView } from "@voloux/ui/primitives";

export function Example() {
  return <MeasuredView>Content</MeasuredView>;
}
```

## Props

| Name         | Type                             | Default     | Description                                                                                                                                            |
| ------------ | -------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ref`        | `Ref<unknown>`                   | `undefined` | Forwarded reference to the underlying host element                                                                                                     |
| `style`      | `PrimitiveStyle`                 | `undefined` | Inline style overrides merged onto the root element                                                                                                    |
| `id`         | `string`                         | `undefined` | Explicit element identifier used for label association and DOM targeting                                                                               |
| `testId`     | `string`                         | `undefined` | Stable `data-testid` selector for automated tests                                                                                                      |
| `measureKey` | `string \| number \| boolean`    | `undefined` | A new value asks for a report, also when the element has not moved. On React Native, where scrolling is not reported, popups use it when they open     |
| `onMeasure`  | `((rect: BoundingRect) => void)` | `undefined` | Called with the place and size in the window before the first paint, and on the web again after scrolling, resizing, and animations around the element |
| `children`   | `ReactNode`                      | `undefined` | Nested content rendered inside the component                                                                                                           |

_Source: `packages/ui/src/primitives/components/measured-view/types/measured_view_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `MeasuredViewModel`, behavior in `MeasuredViewController`, and output serialization in `MeasuredView` under unidirectional `MVC` layer rules.
- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
