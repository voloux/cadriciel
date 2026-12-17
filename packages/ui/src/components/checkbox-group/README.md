# `CheckboxGroup`

`CheckboxGroup` renders a coordinated multi-select checkbox group supporting list and card layouts, horizontal/vertical orientation, select-all toggle, and min/max selection bounds. Exported from `@voloux/ui` and `@voloux/ui/selection`.

## Usage

```tsx
import { CheckboxGroup } from "@voloux/ui/selection";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <CheckboxGroup options={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name             | Type                                    | Default      | Description                                                              |
| ---------------- | --------------------------------------- | ------------ | ------------------------------------------------------------------------ |
| `options`        | `readonly CheckboxGroupOption[]`        | Required     | Selectable option definitions rendered by the control                    |
| `value`          | `readonly string[]`                     | Derived      | Controlled value of the component                                        |
| `defaultValue`   | `readonly string[]`                     | `undefined`  | Initial value used in uncontrolled mode                                  |
| `onChange`       | `((values: readonly string[]) => void)` | `undefined`  | Callback invoked whenever the active value changes                       |
| `label`          | `ReactNode`                             | `undefined`  | Visible text label associated with the control                           |
| `description`    | `ReactNode`                             | `undefined`  | Secondary explanatory text paired with the primary label or title        |
| `selectAllLabel` | `ReactNode`                             | `undefined`  | Configures select all label behavior                                     |
| `variant`        | `"list" \| "card"`                      | `"list"`     | Visual layout variant for the component                                  |
| `orientation`    | `"vertical" \| "horizontal"`            | `"vertical"` | Layout axis (`horizontal` or `vertical`)                                 |
| `min`            | `number`                                | `undefined`  | Minimum allowed numeric value                                            |
| `max`            | `number`                                | `undefined`  | Maximum allowed numeric value                                            |
| `tone`           | `SemanticTone`                          | `"brand"`    | Semantic color ramp applied to background, border, and foreground tokens |
| `disabled`       | `boolean`                               | `undefined`  | Disables interaction and applies muted visual styling when `true`        |
| `ariaLabel`      | `string`                                | `undefined`  | Accessible label exposed to assistive technologies                       |
| `id`             | `string`                                | Derived      | Explicit element identifier used for label association and DOM targeting |
| `testId`         | `string`                                | `undefined`  | Stable `data-testid` selector for automated tests                        |
| `style`          | `PrimitiveStyle`                        | `undefined`  | Inline style overrides merged onto the root element                      |
| `ref`            | `Ref<unknown>`                          | `undefined`  | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/checkbox-group/types/checkbox_group_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `CheckboxGroupModel` and behavior in `CheckboxGroupController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.input`, `config.interaction.press`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
