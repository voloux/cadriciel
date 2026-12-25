# `TextPrimitive`

`TextPrimitive` renders a cross-platform low-level primitive for `@voloux/ui`. Exported from `@voloux/ui/primitives`.

## Usage

```tsx
import { TextPrimitive } from "@voloux/ui/primitives";

export function Example() {
  return <TextPrimitive>Content</TextPrimitive>;
}
```

## Props

| Name             | Type                                                                                | Default     | Description                                                                                                      |
| ---------------- | ----------------------------------------------------------------------------------- | ----------- | ---------------------------------------------------------------------------------------------------------------- |
| `as`             | `\| "span" \| "p" \| "label" \| "h1" \| "h2" \| "h3" \| "h4" \| "h5" \| "h6" \|...` | `"span"`    | Semantic host element tag rendered on web platforms                                                              |
| `ref`            | `Ref<unknown>`                                                                      | `undefined` | Forwarded reference to the underlying host element                                                               |
| `htmlFor`        | `string`                                                                            | `undefined` | Configures html for behavior                                                                                     |
| `numberOfLines`  | `number`                                                                            | `undefined` | Configures number of lines behavior                                                                              |
| `selectable`     | `boolean`                                                                           | `undefined` | Configures selectable behavior                                                                                   |
| `style`          | `PrimitiveStyle`                                                                    | `undefined` | Inline style overrides merged onto the root element                                                              |
| `id`             | `string`                                                                            | `undefined` | Explicit element identifier used for label association and DOM targeting                                         |
| `className`      | `string`                                                                            | `undefined` | Optional CSS class name forwarded on web renderers                                                               |
| `dataAttributes` | `Readonly<Record<string, string>>`                                                  | `{`         | Configures data attributes behavior                                                                              |
| `translate`      | `"yes" \| "no"`                                                                     | `undefined` | Configures translate behavior                                                                                    |
| `dir`            | `"ltr" \| "rtl" \| "auto"`                                                          | `undefined` | Reading direction of the text itself: `"ltr"` for codes and signed numbers, `"auto"` for content in any language |
| `role`           | `string`                                                                            | `undefined` | Explicit `ARIA` role override for the root element                                                               |
| `ariaLabel`      | `string`                                                                            | `undefined` | Accessible label exposed to assistive technologies                                                               |
| `testId`         | `string`                                                                            | `undefined` | Stable `data-testid` selector for automated tests                                                                |
| `children`       | `ReactNode`                                                                         | `undefined` | Nested content rendered inside the component                                                                     |

_Source: `packages/ui/src/primitives/components/text-primitive/types/text_primitive_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `TextPrimitiveModel` and behavior in `TextPrimitiveController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.typography.maxFontScale` from the active `VolouxProvider` context.
- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
