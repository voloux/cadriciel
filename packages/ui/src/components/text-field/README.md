# `TextField`

`TextField` renders a single-line text input supporting static or floating labels, prefix/suffix affixes, inline clear button, character counter, and five surface emphases. Exported from `@voloux/ui` and `@voloux/ui/forms`.

## Usage

```tsx
import { TextField } from "@voloux/ui/forms";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <TextField />
    </VolouxProvider>
  );
}
```

## Props

| Name                 | Type                                                                               | Default                            | Description                                                                          |
| -------------------- | ---------------------------------------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------ |
| `value`              | `string`                                                                           | Derived                            | Controlled value of the component                                                    |
| `defaultValue`       | `string`                                                                           | `undefined`                        | Initial value used in uncontrolled mode                                              |
| `onChange`           | `((value: string) => void)`                                                        | `undefined`                        | Callback invoked whenever the active value changes                                   |
| `onClear`            | `(() => void)`                                                                     | `undefined`                        | Callback invoked when the clear action empties the value                             |
| `onSubmit`           | `((value: string) => void)`                                                        | `undefined`                        | Callback invoked when the user confirms input submission                             |
| `onFocus`            | `(() => void)`                                                                     | `undefined`                        | Callback invoked when the control receives focus                                     |
| `onBlur`             | `(() => void)`                                                                     | `undefined`                        | Callback invoked when the control loses focus                                        |
| `label`              | `string`                                                                           | `undefined`                        | Visible text label associated with the control                                       |
| `labelMode`          | `"static" \| "floating"`                                                           | `"static"`                         | Configures label mode behavior                                                       |
| `placeholder`        | `string`                                                                           | `undefined`                        | Hint text shown while the input value is empty                                       |
| `prefix`             | `ReactNode`                                                                        | `undefined`                        | Leading adornment rendered inside the input frame                                    |
| `suffix`             | `ReactNode`                                                                        | `undefined`                        | Trailing adornment rendered inside the input frame                                   |
| `clearable`          | `boolean`                                                                          | `undefined`                        | Configures clearable behavior                                                        |
| `clearLabel`         | `string`                                                                           | `"Clear input"`                    | Configures clear label behavior                                                      |
| `maxLength`          | `number`                                                                           | `undefined`                        | Configures max length behavior                                                       |
| `showCharacterCount` | `boolean`                                                                          | `undefined`                        | Controls visibility of the character count                                           |
| `invalid`            | `boolean`                                                                          | `undefined`                        | Applies error tone styling and `aria-invalid` semantics                              |
| `disabled`           | `boolean`                                                                          | `undefined`                        | Disables interaction and applies muted visual styling when `true`                    |
| `readOnly`           | `boolean`                                                                          | `undefined`                        | Prevents edits while keeping value focusable and selectable                          |
| `required`           | `boolean`                                                                          | `undefined`                        | Marks the control as required for form validation and assistive tech                 |
| `emphasis`           | `SurfaceEmphasis`                                                                  | `config.defaults.input.emphasis`   | Surface emphasis tier controlling fill, border, and elevation weight                 |
| `shape`              | `"rounded" \| "pill" \| "sharp"`                                                   | `config.defaults.input.shape`      | Corner geometry override (`rounded`, `pill`, or `sharp`)                             |
| `borderless`         | `boolean`                                                                          | `config.defaults.input.borderless` | Suppresses the resting outline border while preserving focus and invalid borders     |
| `fill`               | `"recessed" \| "surface"`                                                          | `undefined`                        | Input surface fill mode (`recessed` or `surface`)                                    |
| `size`               | `TextFieldSize`                                                                    | `"md"`                             | Control sizing step scaled by active geometry density                                |
| `inputType`          | `\| "text" \| "email" \| "password" \| "search" \| "tel" \| "url" \| "number"`     | `"text"`                           | Configures input type behavior                                                       |
| `inputMode`          | `\| "none" \| "text" \| "tel" \| "url" \| "email" \| "numeric" \| "decimal" \|...` | `undefined`                        | Configures input mode behavior                                                       |
| `autoComplete`       | `string`                                                                           | `undefined`                        | Configures auto complete behavior                                                    |
| `autoCapitalize`     | `"none" \| "sentences" \| "words" \| "characters"`                                 | `undefined`                        | Letters that an on-screen keyboard writes as capitals by itself                      |
| `autoCorrect`        | `boolean`                                                                          | `undefined`                        | Whether a keyboard may replace a word that it takes for a typing error               |
| `spellCheck`         | `boolean`                                                                          | `undefined`                        | Whether unknown words are marked, for which some browsers send the text to a service |
| `enterKeyHint`       | `"enter" \| "done" \| "go" \| "next" \| "previous" \| "search" \| "send"`          | `undefined`                        | What the Enter key of an on-screen keyboard says                                     |
| `name`               | `string`                                                                           | `undefined`                        | Form field or icon identifier name                                                   |
| `id`                 | `string`                                                                           | Derived                            | Explicit element identifier used for label association and DOM targeting             |
| `ariaLabel`          | `string`                                                                           | `undefined`                        | Accessible label exposed to assistive technologies                                   |
| `ariaDescribedBy`    | `string`                                                                           | `undefined`                        | Identifier of the element that describes this control                                |
| `testId`             | `string`                                                                           | `undefined`                        | Stable `data-testid` selector for automated tests                                    |
| `style`              | `PrimitiveStyle`                                                                   | `undefined`                        | Inline style overrides merged onto the root element                                  |
| `ref`                | `Ref<unknown>`                                                                     | `undefined`                        | Forwarded reference to the underlying host element                                   |

_Source: `packages/ui/src/components/text-field/types/text_field_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `TextFieldModel`, behavior in `TextFieldController`, and style resolution in `TextFieldMetricsStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.input`, `config.defaults.tokens`, `config.interaction.focusRing`, `config.motion.durationScale`, `config.motion.reducedMotion`, `config.typography.baseSize` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
