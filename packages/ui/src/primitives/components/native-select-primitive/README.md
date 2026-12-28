# `NativeSelectPrimitive`

`NativeSelectPrimitive` renders a cross-platform low-level primitive for `@voloux/ui`. Exported from `@voloux/ui/primitives`.

## Usage

```tsx
import { NativeSelectPrimitive } from "@voloux/ui/primitives";

export function Example() {
  return <NativeSelectPrimitive />;
}
```

## Props

| Name               | Type                                            | Default     | Description                                                                                            |
| ------------------ | ----------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------ |
| `hiddenOnly`       | `boolean`                                       | `undefined` | Configures hidden only behavior                                                                        |
| `name`             | `string`                                        | `undefined` | Form field or icon identifier name                                                                     |
| `id`               | `string`                                        | `undefined` | Explicit element identifier used for label association and DOM targeting                               |
| `value`            | `string`                                        | `""`        | Controlled value of the component                                                                      |
| `placeholder`      | `string`                                        | `undefined` | Hint text shown while the input value is empty                                                         |
| `disabled`         | `boolean`                                       | `undefined` | Disables interaction and applies muted visual styling when `true`                                      |
| `required`         | `boolean`                                       | `undefined` | Marks the control as required for form validation and assistive tech                                   |
| `ariaLabel`        | `string`                                        | `undefined` | Accessible label exposed to assistive technologies                                                     |
| `ariaLabelledBy`   | `string`                                        | `undefined` | Identifier of the element that labels this control                                                     |
| `ariaDescribedBy`  | `string`                                        | `undefined` | Identifier of the element that describes this control                                                  |
| `ariaErrorMessage` | `string`                                        | `undefined` | Configures aria error message behavior                                                                 |
| `ariaInvalid`      | `boolean`                                       | `undefined` | Configures aria invalid behavior                                                                       |
| `options`          | `readonly NativeSelectOption[]`                 | `[]`        | Selectable option definitions rendered by the control                                                  |
| `dataAttributes`   | `Readonly<Record<string, string \| undefined>>` | `undefined` | Data attributes of the select element. `"data-vx-select-arrow": "none"` hides the arrow of the browser |
| `testId`           | `string`                                        | `undefined` | Stable `data-testid` selector for automated tests                                                      |
| `style`            | `PrimitiveStyle`                                | `undefined` | Inline style overrides merged onto the root element                                                    |
| `onChangeValue`    | `((value: string) => void)`                     | `undefined` | Callback invoked on change value                                                                       |
| `onFocus`          | `(() => void)`                                  | `undefined` | Callback invoked when the control receives focus                                                       |
| `onBlur`           | `(() => void)`                                  | `undefined` | Callback invoked when the control loses focus                                                          |
| `ref`              | `Ref<unknown>`                                  | `undefined` | Forwarded reference to the underlying host element                                                     |

_Source: `packages/ui/src/primitives/components/native-select-primitive/types/native_select_primitive_props.ts`._

## Responsibilities

- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
