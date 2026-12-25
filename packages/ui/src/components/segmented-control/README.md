# `SegmentedControl`

`SegmentedControl` renders a single-select segmented tab-like radio bar with animated active thumb indicator, roving keyboard navigation, `RTL` layout support, and semantic tones. Exported from `@voloux/ui` and `@voloux/ui/selection`.

## Usage

```tsx
import { SegmentedControl } from "@voloux/ui/selection";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <SegmentedControl options={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name           | Type                                            | Default     | Description                                                              |
| -------------- | ----------------------------------------------- | ----------- | ------------------------------------------------------------------------ |
| `options`      | `ReadonlyArray<SegmentedControlOption<TValue>>` | Required    | Selectable option definitions rendered by the control                    |
| `value`        | `TValue`                                        | `undefined` | Controlled value of the component                                        |
| `defaultValue` | `TValue`                                        | `undefined` | Initial value used in uncontrolled mode                                  |
| `onChange`     | `((value: TValue) => void)`                     | `undefined` | Callback invoked whenever the active value changes                       |
| `fullWidth`    | `boolean`                                       | `undefined` | Stretches the control to fill the inline width of its container          |
| `size`         | `"sm" \| "md" \| "lg"`                          | `"md"`      | Control sizing step scaled by active geometry density                    |
| `tone`         | `SemanticTone`                                  | `"brand"`   | Semantic color ramp applied to background, border, and foreground tokens |
| `disabled`     | `boolean`                                       | `undefined` | Disables interaction and applies muted visual styling when `true`        |
| `ariaLabel`    | `string`                                        | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`           | `string`                                        | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`       | `string`                                        | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`        | `PrimitiveStyle`                                | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`          | `Ref<unknown>`                                  | `undefined` | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/segmented-control/types/segmented_control_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `SegmentedControlModel` and behavior in `SegmentedControlController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.geometry.concentricRadius`, `config.interaction.focusRing`, `config.interaction.press`, `config.interaction.scrubbing`, `config.motion.layoutTransitions`, `config.typography.fontFamily` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="radio"`, `role="radiogroup"`. In a `FormField` it takes the label, the message, and the state of the field.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
