# `RadioGroup`

`RadioGroup` renders a mutually exclusive radio selection group with roving arrow-key navigation, list and card layouts, horizontal/vertical axes, and semantic tones. Exported from `@voloux/ui` and `@voloux/ui/selection`.

## Usage

```tsx
import { RadioGroup } from "@voloux/ui/selection";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <RadioGroup options={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name           | Type                                      | Default              | Description                                                              |
| -------------- | ----------------------------------------- | -------------------- | ------------------------------------------------------------------------ |
| `options`      | `ReadonlyArray<RadioGroupOption<TValue>>` | Required             | Selectable option definitions rendered by the control                    |
| `value`        | `TValue`                                  | `props.defaultValue` | Controlled value of the component                                        |
| `defaultValue` | `TValue`                                  | `undefined`          | Initial value used in uncontrolled mode                                  |
| `onChange`     | `((value: TValue) => void)`               | `undefined`          | Callback invoked whenever the active value changes                       |
| `label`        | `ReactNode`                               | `undefined`          | Visible text label associated with the control                           |
| `orientation`  | `"horizontal" \| "vertical"`              | `"vertical"`         | Layout axis (`horizontal` or `vertical`)                                 |
| `variant`      | `"list" \| "card"`                        | `"list"`             | Visual layout variant for the component                                  |
| `tone`         | `SemanticTone`                            | `"brand"`            | Semantic color ramp applied to background, border, and foreground tokens |
| `disabled`     | `boolean`                                 | `undefined`          | Disables interaction and applies muted visual styling when `true`        |
| `ariaLabel`    | `string`                                  | `undefined`          | Accessible label exposed to assistive technologies                       |
| `id`           | `string`                                  | Derived              | Explicit element identifier used for label association and DOM targeting |
| `testId`       | `string`                                  | `undefined`          | Stable `data-testid` selector for automated tests                        |
| `style`        | `PrimitiveStyle`                          | `undefined`          | Inline style overrides merged onto the root element                      |
| `ref`          | `Ref<unknown>`                            | `undefined`          | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/radio-group/types/radio_group_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `RadioGroupModel` and behavior in `RadioGroupController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.input`, `config.interaction.focusRing`, `config.interaction.haptics`, `config.interaction.press`, `config.typography.fontFamily`, `config.typography.roles` from the active `VolouxProvider` context.
- **Links in labels:** The `label` and `description` of an option may hold links and other controls. Pressing one of them does not choose the option.
- **Accessibility and keyboard support:** Automatically exposes `role="radio"`, `role="radiogroup"`. Links and other controls in the label or description stay separate, so screen readers and the keyboard reach them.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
