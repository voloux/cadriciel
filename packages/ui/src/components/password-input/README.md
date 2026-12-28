# `PasswordInput`

`PasswordInput` renders a password input with reveal/hide visibility toggle, optional strength meter, and Caps Lock warning indicator. Exported from `@voloux/ui` and `@voloux/ui/forms`.

## Usage

```tsx
import { PasswordInput } from "@voloux/ui/forms";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <PasswordInput />
    </VolouxProvider>
  );
}
```

## Props

| Name                | Type                                                                      | Default                          | Description                                                              |
| ------------------- | ------------------------------------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------ |
| `value`             | `string`                                                                  | Derived                          | Controlled value of the component                                        |
| `defaultValue`      | `string`                                                                  | `undefined`                      | Initial value used in uncontrolled mode                                  |
| `onChange`          | `((value: string) => void)`                                               | `undefined`                      | Callback invoked whenever the active value changes                       |
| `onSubmit`          | `((value: string) => void)`                                               | `undefined`                      | Callback invoked when the user confirms input submission                 |
| `onFocus`           | `(() => void)`                                                            | `undefined`                      | Callback invoked when the control receives focus                         |
| `onBlur`            | `(() => void)`                                                            | `undefined`                      | Callback invoked when the control loses focus                            |
| `label`             | `string`                                                                  | `undefined`                      | Visible text label associated with the control                           |
| `placeholder`       | `string`                                                                  | `undefined`                      | Hint text shown while the input value is empty                           |
| `showStrengthMeter` | `boolean`                                                                 | `undefined`                      | Controls visibility of the strength meter                                |
| `capsLockActive`    | `boolean`                                                                 | `undefined`                      | Configures caps lock active behavior                                     |
| `invalid`           | `boolean`                                                                 | `undefined`                      | Applies error tone styling and `aria-invalid` semantics                  |
| `disabled`          | `boolean`                                                                 | `undefined`                      | Disables interaction and applies muted visual styling when `true`        |
| `readOnly`          | `boolean`                                                                 | `undefined`                      | Prevents edits while keeping value focusable and selectable              |
| `required`          | `boolean`                                                                 | `undefined`                      | Marks the control as required for form validation and assistive tech     |
| `autoComplete`      | `string`                                                                  | `"current-password"`             | Configures auto complete behavior                                        |
| `enterKeyHint`      | `"enter" \| "done" \| "go" \| "next" \| "previous" \| "search" \| "send"` | `undefined`                      | What the Enter key of an on-screen keyboard says                         |
| `emphasis`          | `SurfaceEmphasis`                                                         | `config.defaults.input.emphasis` | Surface emphasis tier controlling fill, border, and elevation weight     |
| `shape`             | `"rounded" \| "pill" \| "sharp"`                                          | `config.defaults.input.shape`    | Corner geometry override (`rounded`, `pill`, or `sharp`)                 |
| `name`              | `string`                                                                  | `undefined`                      | Form field or icon identifier name                                       |
| `id`                | `string`                                                                  | Derived                          | Explicit element identifier used for label association and DOM targeting |
| `ariaLabel`         | `string`                                                                  | `undefined`                      | Accessible label exposed to assistive technologies                       |
| `ariaDescribedBy`   | `string`                                                                  | `undefined`                      | Identifier of the element that describes this control                    |
| `testId`            | `string`                                                                  | `undefined`                      | Stable `data-testid` selector for automated tests                        |
| `style`             | `PrimitiveStyle`                                                          | `undefined`                      | Inline style overrides merged onto the root element                      |
| `ref`               | `Ref<unknown>`                                                            | `undefined`                      | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/password-input/types/password_input_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `PasswordInputModel` and behavior in `PasswordInputController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.input`, `config.interaction.focusRing`, `config.motion.durationScale`, `config.motion.reducedMotion`, `config.typography.baseSize`, `config.typography.fontFamily` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="meter"`, `role="status"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
