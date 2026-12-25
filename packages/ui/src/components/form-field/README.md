# `FormField`

`FormField` renders an accessible form field wrapper pairing a label, required indicator, helper hint, validation error message, and optional live character counter with any input control. `FormField.Root` does the same without drawing anything, for fields with a layout of their own. Exported from `@voloux/ui` and `@voloux/ui/forms`.

## Usage

```tsx
import { FormField, TextField } from "@voloux/ui/forms";
import { VolouxProvider } from "@voloux/ui/surface";

function checkEmail(value: unknown) {
  return String(value ?? "").includes("@") ? undefined : "Enter an email address.";
}

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <FormField hint="We only write about your order." label="Email" validate={checkEmail}>
        <TextField inputType="email" />
      </FormField>
    </VolouxProvider>
  );
}
```

## Props

| Name               | Type                                                                 | Default                                    | Description                                                                           |
| ------------------ | -------------------------------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------- |
| `fieldId`          | `string`                                                             | Generated                                  | Id of the control, from which the ids of the label, hint, and message are made        |
| `label`            | `string`                                                             | `undefined`                                | Visible text label associated with the control                                        |
| `required`         | `boolean`                                                            | `undefined`                                | Marks the control as required for form validation and assistive tech                  |
| `disabled`         | `boolean`                                                            | `undefined`                                | Disables the control in the field and mutes the text around it                        |
| `hint`             | `string`                                                             | `undefined`                                | Help text below the control                                                           |
| `error`            | `string`                                                             | `undefined`                                | Message of the app. Wins over `serverError` and over what the checks of the field say |
| `serverError`      | `string`                                                             | `undefined`                                | Message of the server. Wins over what the checks of the field say                     |
| `value`            | `unknown`                                                            | The value that the control shows           | The value to check                                                                    |
| `text`             | `string`                                                             | `undefined`                                | Text whose characters are counted when `characterCount` is not given                  |
| `schema`           | `StandardSchemaLike`                                                 | `undefined`                                | Schema that checks the value, for example of Zod or Valibot                           |
| `validate`         | `\| ((value: unknown) => string \| null \| Promise<string \| null>)` | `undefined`                                | Checks the value. Returns the message, or nothing when the value is fine              |
| `validationMode`   | `FormFieldValidationMode`                                            | `config.defaults.formField.validationMode` | When the value is checked, see below                                                  |
| `onValidityChange` | `((validity: FormFieldValidityState) => void)`                       | `undefined`                                | Callback invoked with the state of the field when it changes                          |
| `characterCount`   | `number`                                                             | Counted in `text`                          | Number of characters for the counter                                                  |
| `maxCharacters`    | `number`                                                             | `undefined`                                | Shows a counter with this limit                                                       |
| `testId`           | `string`                                                             | `undefined`                                | Stable `data-testid` selector for automated tests                                     |
| `style`            | `PrimitiveStyle`                                                     | `undefined`                                | Inline style overrides merged onto the root element                                   |
| `children`         | `ReactNode`                                                          | Derived                                    | Nested content rendered inside the component                                          |

_Source: `packages/ui/src/components/form-field/types/form_field_props.ts`._

## When a Field Is Checked

| `validationMode`                 | First check                       |
| -------------------------------- | --------------------------------- |
| `onBlur`, `onBlurThenChange`     | When the visitor leaves the field |
| `onSubmit`, `onSubmitThenChange` | When the form is sent             |
| `onChange`                       | With the first change             |
| `eager`                          | At once                           |

- From then on, the field is checked with every change, so that a message goes away as soon as the value is fine.
- The value is checked once the app has rendered it. A value that the app refuses or corrects is judged as it is shown.
- Moving between the parts of a control, to its buttons, or into its popup is not leaving the field. A choice made without the focus in the field is checked at once.
- Values that the app sets itself, for example when it empties the form after sending it, are only checked while a message is visible.
- Sending the surrounding `<form>` checks every field in it, and resetting it starts over. React Native has no forms: call `notifySubmit()` of `FormFieldContext` there.
- With several controls in one field, pass `value` to the field, so that it checks them together.

## Your Own Controls

Every form control of the package tells the field which value it shows. Two hooks do the same for a control of your own, and `FormFieldContext` has the ids and the state for its attributes. A native `<input>` in `FormField.Control` needs neither.

```tsx
import { useContext, useState } from "react";

import { FormFieldContext, useFormFieldChange, useFormFieldValue } from "@voloux/ui/forms";

export function PlanPicker(props: { readonly onChange?: (plan: string) => void }) {
  const field = useContext(FormFieldContext);
  const [plan, setPlan] = useState("basic");
  const onChange = useFormFieldChange(props.onChange);
  useFormFieldValue(plan);

  return (
    <button
      aria-describedby={field?.describedBy}
      aria-pressed={plan === "team"}
      id={field?.fieldId}
      onClick={() => {
        const nextPlan = plan === "team" ? "basic" : "team";
        setPlan(nextPlan);
        onChange(nextPlan);
      }}
      type="button"
    >
      Team plan
    </button>
  );
}
```

Pass `true` as the second argument of `useFormFieldValue` while the visitor is still entering the value, for example while a thumb is dragged.

## Responsibilities

- **Architecture and state:** `FormFieldValidationModel` and `FormFieldValidationController` hold what was checked and when, `FormFieldModel` and `FormFieldController` what is drawn, under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.formField`, `config.motion.durationScale`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.textWrapBody` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="alert"`, `role="group"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
