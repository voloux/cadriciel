# `ScrollViewPrimitive`

`ScrollViewPrimitive` renders a cross-platform low-level primitive for `@voloux/ui`. Exported from `@voloux/ui/primitives`.

## Usage

```tsx
import { ScrollViewPrimitive } from "@voloux/ui/primitives";

export function Example() {
  return <ScrollViewPrimitive>Content</ScrollViewPrimitive>;
}
```

## Props

| Name                  | Type                                     | Default     | Description                                                                |
| --------------------- | ---------------------------------------- | ----------- | -------------------------------------------------------------------------- |
| `ref`                 | `Ref<unknown>`                           | `undefined` | Forwarded reference to the underlying host element                         |
| `horizontal`          | `boolean`                                | `undefined` | Configures horizontal behavior                                             |
| `showScrollIndicator` | `boolean`                                | `undefined` | Controls visibility of the scroll indicator                                |
| `scrollbar`           | `"native" \| "overlay-thin" \| "hidden"` | `undefined` | Configures scrollbar behavior                                              |
| `style`               | `PrimitiveStyle`                         | `undefined` | Inline style overrides merged onto the root element                        |
| `contentStyle`        | `PrimitiveStyle`                         | `undefined` | Configures content style behavior                                          |
| `minContentWidth`     | `number`                                 | `undefined` | The width that content needs which scrolls both ways, such as a wide table |
| `id`                  | `string`                                 | `undefined` | Explicit element identifier used for label association and DOM targeting   |
| `role`                | `string`                                 | `undefined` | Explicit `ARIA` role override for the root element                         |
| `ariaLabel`           | `string`                                 | `undefined` | Accessible label exposed to assistive technologies                         |
| `tabIndex`            | `number`                                 | `undefined` | Configures tab index behavior                                              |
| `testId`              | `string`                                 | `undefined` | Stable `data-testid` selector for automated tests                          |
| `onScroll`            | `((metrics: ScrollMetrics) => void)`     | `undefined` | Callback invoked on scroll                                                 |
| `children`            | `ReactNode`                              | `undefined` | Nested content rendered inside the component                               |

_Source: `packages/ui/src/primitives/components/scroll-view-primitive/types/scroll_view_primitive_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ScrollViewPrimitiveModel` and behavior in `ScrollViewPrimitiveController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.layout.scrollbar` from the active `VolouxProvider` context.
- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
