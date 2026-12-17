# `OtpInput`

`OtpInput` renders a segmented one-time verification code input with automatic focus advance, paste splitting, optional masking, and numeric or alphanumeric modes. Exported from `@voloux/ui` and `@voloux/ui/forms`.

## Usage

```tsx
import { OtpInput } from "@voloux/ui/forms";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <OtpInput />
    </VolouxProvider>
  );
}
```

## Props

| Name           | Type                        | Default               | Description                                                              |
| -------------- | --------------------------- | --------------------- | ------------------------------------------------------------------------ |
| `length`       | `number`                    | `6`                   | Configures length behavior                                               |
| `value`        | `string`                    | Derived               | Controlled value of the component                                        |
| `defaultValue` | `string`                    | `undefined`           | Initial value used in uncontrolled mode                                  |
| `alphanumeric` | `boolean`                   | `undefined`           | Configures alphanumeric behavior                                         |
| `masked`       | `boolean`                   | `undefined`           | Configures masked behavior                                               |
| `disabled`     | `boolean`                   | `undefined`           | Disables interaction and applies muted visual styling when `true`        |
| `invalid`      | `boolean`                   | `undefined`           | Applies error tone styling and `aria-invalid` semantics                  |
| `ariaLabel`    | `string`                    | `"Verification code"` | Accessible label exposed to assistive technologies                       |
| `id`           | `string`                    | `undefined`           | Explicit element identifier used for label association and DOM targeting |
| `testId`       | `string`                    | `undefined`           | Stable `data-testid` selector for automated tests                        |
| `style`        | `PrimitiveStyle`            | `undefined`           | Inline style overrides merged onto the root element                      |
| `onChange`     | `((value: string) => void)` | `undefined`           | Callback invoked whenever the active value changes                       |
| `onComplete`   | `((value: string) => void)` | `undefined`           | Callback invoked on complete                                             |

_Source: `packages/ui/src/components/otp-input/types/otp_input_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `OtpInputModel` and behavior in `OtpInputController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.input`, `config.motion.durationScale`, `config.motion.reducedMotion`, `config.typography.baseSize`, `config.typography.fontFamily`, `config.typography.weights` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="group"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
