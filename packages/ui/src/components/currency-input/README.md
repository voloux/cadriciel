# `CurrencyInput`

`CurrencyInput` renders a locale-aware monetary input backed by exact integer minor units (e.g. cents) to avoid floating-point rounding drift, with optional multi-currency selection. Exported from `@voloux/ui` and `@voloux/ui/forms`.

## Usage

```tsx
import { CurrencyInput } from "@voloux/ui/forms";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <CurrencyInput />
    </VolouxProvider>
  );
}
```

## Props

| Name                 | Type                             | Default                          | Description                                                              |
| -------------------- | -------------------------------- | -------------------------------- | ------------------------------------------------------------------------ |
| `minorUnits`         | `number`                         | Derived                          | Controlled amount in the smallest unit of the currency, such as cents    |
| `defaultMinorUnits`  | `number`                         | `undefined`                      | Initial uncontrolled minor units                                         |
| `onChangeMinorUnits` | `((minorUnits: number) => void)` | `undefined`                      | Callback invoked on change minor units                                   |
| `currency`           | `string`                         | Derived                          | Controlled ISO 4217 code of the currency                                 |
| `currencies`         | `readonly string[]`              | `undefined`                      | Currency codes that people can choose from                               |
| `onCurrencyChange`   | `((currency: string) => void)`   | `undefined`                      | Callback invoked on currency change                                      |
| `locale`             | `string`                         | `i18nLocale`                     | BCP 47 locale tag overriding the active i18n provider locale             |
| `minorUnitExponent`  | `number`                         | The one of the currency          | Digits of the smallest unit: `2` for cents, `0` for yen                  |
| `allowNegative`      | `boolean`                        | `undefined`                      | Configures allow negative behavior                                       |
| `scrubbable`         | `boolean`                        | `undefined`                      | Configures scrubbable behavior                                           |
| `placeholder`        | `string`                         | `"0.00"`                         | Hint text shown while the field is edited and empty                      |
| `invalid`            | `boolean`                        | `undefined`                      | Applies error tone styling and `aria-invalid` semantics                  |
| `disabled`           | `boolean`                        | `undefined`                      | Disables interaction and applies muted visual styling when `true`        |
| `readOnly`           | `boolean`                        | `undefined`                      | Prevents edits while keeping value focusable and selectable              |
| `required`           | `boolean`                        | `undefined`                      | Marks the control as required for form validation and assistive tech     |
| `emphasis`           | `SurfaceEmphasis`                | `config.defaults.input.emphasis` | Surface emphasis tier controlling fill, border, and elevation weight     |
| `name`               | `string`                         | `undefined`                      | Form field or icon identifier name                                       |
| `id`                 | `string`                         | Derived                          | Explicit element identifier used for label association and DOM targeting |
| `ariaLabel`          | `string`                         | `"Amount in USD"`                | Accessible label exposed to assistive technologies                       |
| `ariaDescribedBy`    | `string`                         | `undefined`                      | Identifier of the element that describes this control                    |
| `testId`             | `string`                         | `undefined`                      | Stable `data-testid` selector for automated tests                        |
| `style`              | `PrimitiveStyle`                 | `undefined`                      | Inline style overrides merged onto the root element                      |
| `ref`                | `Ref<unknown>`                   | `undefined`                      | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/currency-input/types/currency_input_props.ts`._

## Responsibilities

- **Amounts of every language:** Shows amounts in the format of the active language, and while the field is edited as plain numbers with its decimal sign (`1234,50`). Reads digits of every script, currency signs, and grouping. An amount of zero makes room for the first digit, and an emptied field stands for zero.
- **Smallest units:** Uses as many decimals as the currency has. Choosing another currency in the field keeps the amount: $12.00 become ¥12, and `onChangeMinorUnits` reports `12`.
- **Architecture and state:** Separates state in `CurrencyInputModel` and behavior in `CurrencyInputController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.input`, `config.interaction.scrubbing`, `config.motion.durationScale`, `config.motion.reducedMotion`, `config.typography.baseSize`, `config.typography.fontFamily` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="group"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
