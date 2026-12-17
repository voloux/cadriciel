# `PinPad`

`PinPad` renders a touch- and keyboard-accessible numeric `PIN` entry pad with optional deterministic digit scrambling and biometric unlock action. Exported from `@voloux/ui` and `@voloux/ui/forms`.

## Usage

```tsx
import { PinPad } from "@voloux/ui/forms";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <PinPad />
    </VolouxProvider>
  );
}
```

## Props

| Name             | Type                        | Default            | Description                                                              |
| ---------------- | --------------------------- | ------------------ | ------------------------------------------------------------------------ |
| `length`         | `number`                    | `4`                | Configures length behavior                                               |
| `value`          | `string`                    | Derived            | Controlled value of the component                                        |
| `defaultValue`   | `string`                    | `undefined`        | Initial value used in uncontrolled mode                                  |
| `scrambled`      | `boolean`                   | `undefined`        | Configures scrambled behavior                                            |
| `scrambleSeed`   | `number`                    | `undefined`        | Configures scramble seed behavior                                        |
| `showBiometric`  | `boolean`                   | `undefined`        | Controls visibility of the biometric                                     |
| `biometricLabel` | `string`                    | `"Use biometrics"` | Configures biometric label behavior                                      |
| `disabled`       | `boolean`                   | `undefined`        | Disables interaction and applies muted visual styling when `true`        |
| `invalid`        | `boolean`                   | `undefined`        | Applies error tone styling and `aria-invalid` semantics                  |
| `ariaLabel`      | `string`                    | `"PIN keypad"`     | Accessible label exposed to assistive technologies                       |
| `id`             | `string`                    | Derived            | Explicit element identifier used for label association and DOM targeting |
| `testId`         | `string`                    | `undefined`        | Stable `data-testid` selector for automated tests                        |
| `style`          | `PrimitiveStyle`            | `undefined`        | Inline style overrides merged onto the root element                      |
| `onChange`       | `((value: string) => void)` | `undefined`        | Callback invoked whenever the active value changes                       |
| `onComplete`     | `((value: string) => void)` | `undefined`        | Callback invoked on complete                                             |
| `onBiometric`    | `(() => void)`              | `undefined`        | Callback invoked on biometric                                            |

_Source: `packages/ui/src/components/pin-pad/types/pin_pad_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `PinPadModel` and behavior in `PinPadController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.focusRing`, `config.interaction.press`, `config.motion.durationScale`, `config.motion.reducedMotion`, `config.motion.springs`, `config.typography.fontFamily` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="group"`, `role="status"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
