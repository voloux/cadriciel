# `Switch`

`Switch` renders a binary toggle switch with elastic thumb elongation, spring translation, loading indicator, `RTL` mirroring support, three sizes, and all semantic tones. Exported from `@voloux/ui` and `@voloux/ui/selection`.

## Usage

```tsx
import { Switch } from "@voloux/ui/selection";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Switch />
    </VolouxProvider>
  );
}
```

## Props

| Name              | Type                             | Default                         | Description                                                                 |
| ----------------- | -------------------------------- | ------------------------------- | --------------------------------------------------------------------------- |
| `checked`         | `boolean`                        | `props.defaultChecked === true` | Controlled checked state                                                    |
| `defaultChecked`  | `boolean`                        | `undefined`                     | Initial unchecked or checked state for uncontrolled usage                   |
| `onCheckedChange` | `((checked: boolean) => void)`   | `undefined`                     | Callback invoked when the checked state toggles                             |
| `label`           | `ReactNode`                      | `undefined`                     | Visible text label associated with the control                              |
| `description`     | `ReactNode`                      | `undefined`                     | Secondary explanatory text paired with the primary label or title           |
| `loading`         | `boolean`                        | `undefined`                     | Displays loading feedback and suppresses duplicate activation while pending |
| `disabled`        | `boolean`                        | `undefined`                     | Disables interaction and applies muted visual styling when `true`           |
| `size`            | `SwitchSize`                     | `"md"`                          | Size of the switch, which follows the text size                             |
| `shape`           | `"pill" \| "rounded" \| "sharp"` | `config.defaults.switch.shape`  | Corner geometry override (`rounded`, `pill`, or `sharp`)                    |
| `tone`            | `SemanticTone`                   | `"brand"`                       | Semantic color ramp applied to background, border, and foreground tokens    |
| `ariaLabel`       | `string`                         | `undefined`                     | Accessible label exposed to assistive technologies                          |
| `ariaDescribedBy` | `string`                         | `undefined`                     | Identifier of the element that describes this control                       |
| `id`              | `string`                         | Derived                         | Explicit element identifier used for label association and DOM targeting    |
| `testId`          | `string`                         | `undefined`                     | Stable `data-testid` selector for automated tests                           |
| `style`           | `PrimitiveStyle`                 | `undefined`                     | Inline style overrides merged onto the root element                         |
| `ref`             | `Ref<unknown>`                   | `undefined`                     | Forwarded reference to the underlying host element                          |

_Source: `packages/ui/src/components/switch/types/switch_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `SwitchModel`, behavior in `SwitchController`, and style resolution in `SwitchMetricsStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.switch`, `config.interaction.focusRing`, `config.interaction.gestures`, `config.interaction.press`, `config.surface.elevation`, `config.typography.fontFamily` from the active `VolouxProvider` context.
- **Size and alignment:** Follows `config.typography.baseSize`. The switch stands on the first line of its label, also when the label wraps or has a description. For a label that is higher than a line of text, such as one with an avatar, `style={{ alignItems: "center" }}` puts the switch in the middle.
- **Links in labels:** `label` and `description` may hold links and other controls. Pressing one of them does not change the switch.
- **Accessibility and keyboard support:** Automatically exposes `role="switch"`, named by `ariaLabel`, by its own `label`, or else by the label of its `FormField`. Links and other controls in the label or description stay separate, so screen readers and the keyboard reach them.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
