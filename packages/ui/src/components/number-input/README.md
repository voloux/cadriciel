# `NumberInput`

`NumberInput` renders a numeric input with increment and decrement steppers, keyboard arrow support, min/max clamping, and configurable decimal precision. Exported from `@voloux/ui` and `@voloux/ui/forms`.

## Usage

```tsx
import { NumberInput } from "@voloux/ui/forms";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <NumberInput />
    </VolouxProvider>
  );
}
```

## Props

| Name              | Type                             | Default                          | Description                                                                       |
| ----------------- | -------------------------------- | -------------------------------- | --------------------------------------------------------------------------------- |
| `value`           | `number`                         | Derived                          | Controlled value of the component                                                 |
| `defaultValue`    | `number`                         | `undefined`                      | Initial value used in uncontrolled mode                                           |
| `onChange`        | `((value: number) => void)`      | `undefined`                      | Callback invoked whenever the active value changes                                |
| `onFocus`         | `(() => void)`                   | `undefined`                      | Callback invoked when the control receives focus                                  |
| `onBlur`          | `(() => void)`                   | `undefined`                      | Callback invoked when the control loses focus                                     |
| `min`             | `number`                         | `undefined`                      | Minimum allowed numeric value                                                     |
| `max`             | `number`                         | `undefined`                      | Maximum allowed numeric value                                                     |
| `step`            | `number`                         | `1`                              | Numeric increment step for pointer and keyboard adjustments                       |
| `precision`       | `number`                         | `undefined`                      | Number of decimals to show and to round to; without it, all decimals are shown    |
| `locale`          | `string`                         | `i18nLocale`                     | BCP 47 locale tag for signs and digits; thousands are only grouped when it is set |
| `scrubbable`      | `boolean`                        | `undefined`                      | Configures scrubbable behavior                                                    |
| `placeholder`     | `string`                         | `undefined`                      | Hint text shown while the input value is empty                                    |
| `invalid`         | `boolean`                        | `undefined`                      | Applies error tone styling and `aria-invalid` semantics                           |
| `disabled`        | `boolean`                        | `undefined`                      | Disables interaction and applies muted visual styling when `true`                 |
| `readOnly`        | `boolean`                        | `undefined`                      | Prevents edits while keeping value focusable and selectable                       |
| `required`        | `boolean`                        | `undefined`                      | Marks the control as required for form validation and assistive tech              |
| `emphasis`        | `SurfaceEmphasis`                | `config.defaults.input.emphasis` | Surface emphasis tier controlling fill, border, and elevation weight              |
| `shape`           | `"rounded" \| "pill" \| "sharp"` | `config.defaults.input.shape`    | Corner geometry override (`rounded`, `pill`, or `sharp`)                          |
| `name`            | `string`                         | `undefined`                      | Form field or icon identifier name                                                |
| `id`              | `string`                         | Derived                          | Explicit element identifier used for label association and DOM targeting          |
| `ariaLabel`       | `string`                         | `undefined`                      | Accessible label exposed to assistive technologies                                |
| `ariaDescribedBy` | `string`                         | `undefined`                      | Identifier of the element that describes this control                             |
| `testId`          | `string`                         | `undefined`                      | Stable `data-testid` selector for automated tests                                 |
| `style`           | `PrimitiveStyle`                 | `undefined`                      | Inline style overrides merged onto the root element                               |
| `ref`             | `Ref<unknown>`                   | `undefined`                      | Forwarded reference to the underlying host element                                |

_Source: `packages/ui/src/components/number-input/types/number_input_props.ts`._

## Responsibilities

- **Numbers of every language:** Reads and shows the decimal sign and digits of the active language, also from keyboards with other digits. While the field is edited, it shows plain numbers without grouping (`1234,5` instead of `1.234,5`). Values such as years are never grouped unless `locale` is set.
- **Architecture and state:** Separates state in `NumberInputModel` and behavior in `NumberInputController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.input`, `config.interaction.focusRing`, `config.interaction.press`, `config.interaction.scrubbing`, `config.motion.durationScale`, `config.motion.reducedMotion` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="spinbutton"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
