# `PhoneInput`

`PhoneInput` renders an international phone number input with searchable country dial-code picker, live formatting, and E.164 normalization. Exported from `@voloux/ui` and `@voloux/ui/forms`.

## Usage

```tsx
import { PhoneInput } from "@voloux/ui/forms";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <PhoneInput />
    </VolouxProvider>
  );
}
```

## Numbers with a calling code

The field shows the calling code of the country in front of the number. A number that is typed or pasted with its own code, such as `+44 20 7946 0958` or `0044 20 7946 0958`, selects its country, and the code leaves the text. `onCountryChange` runs before `onChange` then. The code stays in the text when its country is not among `countries`, or when `countryCode` is given without `onCountryChange`.

`onChange` gets the text of the field, and the whole number in the E.164 format, or `null` while it is too short or too long. Store the second one:

```tsx
<PhoneInput onChange={(formatted, e164, details) => save(e164, details.countryCode)} />
```

## Props

| Name                 | Type                                                                         | Default                            | Description                                                              |
| -------------------- | ---------------------------------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------------ |
| `ref`                | `Ref<unknown>`                                                               | `undefined`                        | Forwarded reference to the underlying host element                       |
| `value`              | `string`                                                                     | Derived                            | Controlled value of the component                                        |
| `defaultValue`       | `string`                                                                     | `undefined`                        | Initial value used in uncontrolled mode                                  |
| `countryCode`        | `string`                                                                     | Derived                            | Code of the selected country, such as `"US"`                             |
| `defaultCountryCode` | `string`                                                                     | `undefined`                        | Initial uncontrolled country code                                        |
| `countries`          | `readonly PhoneCountry[]`                                                    | `undefined`                        | Countries to choose from, instead of the ten that are built in           |
| `onChange`           | `\| ((formatted: string, e164: string \| null, details: PhoneInputChange...` | `undefined`                        | Callback invoked whenever the active value changes                       |
| `onCountryChange`    | `((country: PhoneCountry) => void)`                                          | `undefined`                        | Callback invoked on country change                                       |
| `placeholder`        | `string`                                                                     | `"(555`                            | Hint text shown while the input value is empty                           |
| `searchPlaceholder`  | `string`                                                                     | `"Search country or dial code..."` | Configures search placeholder behavior                                   |
| `disabled`           | `boolean`                                                                    | `undefined`                        | Disables interaction and applies muted visual styling when `true`        |
| `readOnly`           | `boolean`                                                                    | `undefined`                        | Prevents edits while keeping value focusable and selectable              |
| `invalid`            | `boolean`                                                                    | `undefined`                        | Applies error tone styling and `aria-invalid` semantics                  |
| `ariaLabel`          | `string`                                                                     | `"Phone number"`                   | Accessible label exposed to assistive technologies                       |
| `id`                 | `string`                                                                     | Derived                            | Explicit element identifier used for label association and DOM targeting |
| `testId`             | `string`                                                                     | `undefined`                        | Stable `data-testid` selector for automated tests                        |
| `style`              | `PrimitiveStyle`                                                             | `undefined`                        | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/phone-input/types/phone_input_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `PhoneInputModel` and behavior in `PhoneInputController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.input`, `config.layout.zIndex`, `config.motion.durationScale`, `config.motion.reducedMotion`, `config.typography.baseSize`, `config.typography.fontFamily` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="combobox"`, `role="listbox"`, `role="option"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
