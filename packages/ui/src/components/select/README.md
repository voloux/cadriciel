# `Select`

`Select` renders a single-select dropdown supporting grouped options, descriptions, optional live search filtering, keyboard navigation, three sizes, and semantic tones. Exported from `@voloux/ui` and `@voloux/ui/selection`.

## Usage

```tsx
import { Select } from "@voloux/ui/selection";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Select options={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name                | Type                                                               | Default                                    | Description                                                                                                     |
| ------------------- | ------------------------------------------------------------------ | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| `options`           | `ReadonlyArray<SelectOption<TValue> \| SelectOptionGroup<TValue>>` | Required                                   | Selectable option definitions rendered by the control                                                           |
| `value`             | `TValue`                                                           | `props.defaultValue`                       | Controlled value of the component                                                                               |
| `defaultValue`      | `TValue`                                                           | `undefined`                                | Initial value used in uncontrolled mode                                                                         |
| `onChange`          | `((value: TValue) => void)`                                        | `undefined`                                | Callback invoked whenever the active value changes                                                              |
| `placeholder`       | `string`                                                           | `"Select..."`                              | Hint text shown while the input value is empty                                                                  |
| `searchable`        | `boolean`                                                          | `undefined`                                | Configures searchable behavior                                                                                  |
| `searchPlaceholder` | `string`                                                           | `"Search options"`                         | Configures search placeholder behavior                                                                          |
| `emptyText`         | `string`                                                           | `messages.noResults`                       | Configures empty text behavior                                                                                  |
| `disabled`          | `boolean`                                                          | `undefined`                                | Disables interaction and applies muted visual styling when `true`                                               |
| `name`              | `string`                                                           | `undefined`                                | Form field or icon identifier name                                                                              |
| `nativeProgressive` | `boolean`                                                          | `config.defaults.select.nativeProgressive` | Uses the select element of the browser, with its own list. Without effect with `searchable` and on React Native |
| `size`              | `"sm" \| "md" \| "lg"`                                             | `"md"`                                     | Control sizing step scaled by active geometry density                                                           |
| `shape`             | `"rounded" \| "pill" \| "sharp"`                                   | `config.defaults.input.shape`              | Corner geometry override (`rounded`, `pill`, or `sharp`)                                                        |
| `tone`              | `SemanticTone`                                                     | `"brand"`                                  | Semantic color ramp applied to background, border, and foreground tokens                                        |
| `ariaLabel`         | `string`                                                           | `"Options"`                                | Accessible label exposed to assistive technologies                                                              |
| `id`                | `string`                                                           | `undefined`                                | Explicit element identifier used for label association and DOM targeting                                        |
| `testId`            | `string`                                                           | `undefined`                                | Stable `data-testid` selector for automated tests                                                               |
| `style`             | `PrimitiveStyle`                                                   | `undefined`                                | Inline style overrides merged onto the root element                                                             |
| `ref`               | `Ref<unknown>`                                                     | `undefined`                                | Forwarded reference to the underlying host element                                                              |

_Source: `packages/ui/src/components/select/types/select_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `SelectModel` and behavior in `SelectController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.input`, `config.defaults.tokens`, `config.interaction.focusRing`, `config.interaction.haptics`, `config.interaction.menuOpenOnPointerDown`, `config.layout.zIndex`, `config.typography.overlineTransform` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="combobox"`, `role="listbox"`, `role="option"`. `Enter` and `Space` choose the highlighted option. Typed text goes to an open search field, which stays in place while the options scroll, or to the next match without one.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
