# `FormField`

`FormField` renders an accessible form field wrapper pairing a label, required indicator, helper hint, validation error message, and optional live character counter with any input control. Exported from `@voloux/ui` and `@voloux/ui/forms`.

## Usage

```tsx
import { FormField } from "@voloux/ui/forms";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <FormField>Content</FormField>
    </VolouxProvider>
  );
}
```

## Props

| Name               | Type                                                                 | Default                                    | Description                                                                       |
| ------------------ | -------------------------------------------------------------------- | ------------------------------------------ | --------------------------------------------------------------------------------- |
| `fieldId`          | `string`                                                             | ``vx-field-${generatedId`                  | Configures field id behavior                                                      |
| `label`            | `string`                                                             | `undefined`                                | Visible text label associated with the control                                    |
| `required`         | `boolean`                                                            | `undefined`                                | Marks the control as required for form validation and assistive tech              |
| `disabled`         | `boolean`                                                            | `undefined`                                | Disables interaction and applies muted visual styling when `true`                 |
| `hint`             | `string`                                                             | `undefined`                                | Configures hint behavior                                                          |
| `error`            | `string`                                                             | `undefined`                                | Configures error behavior                                                         |
| `serverError`      | `string`                                                             | `undefined`                                | Configures server error behavior                                                  |
| `value`            | `unknown`                                                            | `undefined`                                | Controlled value of the component                                                 |
| `text`             | `string`                                                             | `undefined`                                | Plain text input processed or displayed by the component                          |
| `schema`           | `StandardSchemaLike`                                                 | `undefined`                                | Configures schema behavior                                                        |
| `validate`         | `\| ((value: unknown) => string \| null \| Promise<string \| null>)` | `undefined`                                | Configures validate behavior                                                      |
| `validationMode`   | `FormFieldValidationMode`                                            | `config.defaults.formField.validationMode` | Validation trigger schedule overriding `config.defaults.formField.validationMode` |
| `onValidityChange` | `((validity: FormFieldValidityState) => void)`                       | `undefined`                                | Callback invoked on validity change                                               |
| `characterCount`   | `number`                                                             | `undefined`                                | Configures character count behavior                                               |
| `maxCharacters`    | `number`                                                             | `undefined`                                | Configures max characters behavior                                                |
| `testId`           | `string`                                                             | `undefined`                                | Stable `data-testid` selector for automated tests                                 |
| `style`            | `PrimitiveStyle`                                                     | `undefined`                                | Inline style overrides merged onto the root element                               |
| `children`         | `ReactNode`                                                          | Derived                                    | Nested content rendered inside the component                                      |

_Source: `packages/ui/src/components/form-field/types/form_field_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `FormFieldModel` and behavior in `FormFieldController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.formField`, `config.motion.durationScale`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.textWrapBody` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="alert"`, `role="group"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
