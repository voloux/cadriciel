# `TextArea`

`TextArea` renders a multiline text input with optional auto-growing height, live character/word counters, and Cmd/Ctrl+Enter submission shortcut. Exported from `@voloux/ui` and `@voloux/ui/forms`.

## Usage

```tsx
import { TextArea } from "@voloux/ui/forms";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <TextArea />
    </VolouxProvider>
  );
}
```

## Props

| Name               | Type                                               | Default                          | Description                                                                          |
| ------------------ | -------------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------ |
| `value`            | `string`                                           | Derived                          | Controlled value of the component                                                    |
| `defaultValue`     | `string`                                           | `undefined`                      | Initial value used in uncontrolled mode                                              |
| `onChange`         | `((value: string) => void)`                        | `undefined`                      | Callback invoked whenever the active value changes                                   |
| `onSubmitShortcut` | `((value: string) => void)`                        | `undefined`                      | Callback invoked on submit shortcut                                                  |
| `onFocus`          | `(() => void)`                                     | `undefined`                      | Callback invoked when the control receives focus                                     |
| `onBlur`           | `(() => void)`                                     | `undefined`                      | Callback invoked when the control loses focus                                        |
| `label`            | `string`                                           | `undefined`                      | Visible text label associated with the control                                       |
| `placeholder`      | `string`                                           | `undefined`                      | Hint text shown while the input value is empty                                       |
| `rows`             | `number`                                           | `3`                              | Row dataset rendered by the table or collection                                      |
| `maxRows`          | `number`                                           | `10`                             | Configures max rows behavior                                                         |
| `autoGrow`         | `boolean`                                          | `undefined`                      | Configures auto grow behavior                                                        |
| `resizable`        | `"none" \| "vertical" \| "both"`                   | `"none"`                         | Configures resizable behavior                                                        |
| `maxLength`        | `number`                                           | `undefined`                      | Configures max length behavior                                                       |
| `autoCapitalize`   | `"none" \| "sentences" \| "words" \| "characters"` | `undefined`                      | Letters that an on-screen keyboard writes as capitals by itself                      |
| `autoCorrect`      | `boolean`                                          | `undefined`                      | Whether a keyboard may replace a word that it takes for a typing error               |
| `spellCheck`       | `boolean`                                          | `undefined`                      | Whether unknown words are marked, for which some browsers send the text to a service |
| `countMode`        | `"characters" \| "words" \| "both"`                | `"characters"`                   | Configures count mode behavior                                                       |
| `invalid`          | `boolean`                                          | `undefined`                      | Applies error tone styling and `aria-invalid` semantics                              |
| `disabled`         | `boolean`                                          | `undefined`                      | Disables interaction and applies muted visual styling when `true`                    |
| `readOnly`         | `boolean`                                          | `undefined`                      | Prevents edits while keeping value focusable and selectable                          |
| `required`         | `boolean`                                          | `undefined`                      | Marks the control as required for form validation and assistive tech                 |
| `emphasis`         | `SurfaceEmphasis`                                  | `config.defaults.input.emphasis` | Surface emphasis tier controlling fill, border, and elevation weight                 |
| `shape`            | `"rounded" \| "pill" \| "sharp"`                   | `config.defaults.input.shape`    | Corner geometry override (`rounded`, `pill`, or `sharp`)                             |
| `name`             | `string`                                           | `undefined`                      | Form field or icon identifier name                                                   |
| `id`               | `string`                                           | Derived                          | Explicit element identifier used for label association and DOM targeting             |
| `ariaLabel`        | `string`                                           | `undefined`                      | Accessible label exposed to assistive technologies                                   |
| `ariaDescribedBy`  | `string`                                           | `undefined`                      | Identifier of the element that describes this control                                |
| `testId`           | `string`                                           | `undefined`                      | Stable `data-testid` selector for automated tests                                    |
| `style`            | `PrimitiveStyle`                                   | `undefined`                      | Inline style overrides merged onto the root element                                  |
| `ref`              | `Ref<unknown>`                                     | `undefined`                      | Forwarded reference to the underlying host element                                   |

_Source: `packages/ui/src/components/text-area/types/text_area_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `TextAreaModel` and behavior in `TextAreaController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.input`, `config.interaction.resizing`, `config.motion.durationScale`, `config.motion.layoutTransitions`, `config.motion.reducedMotion`, `config.typography.baseSize` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="separator"`, `role="status"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
