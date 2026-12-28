# `SearchInput`

`SearchInput` renders a search input with keyboard shortcut badge, clear button, recent-query suggestions dropdown, and validation state support. Exported from `@voloux/ui` and `@voloux/ui/forms`.

## Usage

```tsx
import { SearchInput } from "@voloux/ui/forms";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <SearchInput />
    </VolouxProvider>
  );
}
```

## Props

| Name                | Type                             | Default                          | Description                                                              |
| ------------------- | -------------------------------- | -------------------------------- | ------------------------------------------------------------------------ |
| `value`             | `string`                         | Derived                          | Controlled value of the component                                        |
| `defaultValue`      | `string`                         | `undefined`                      | Initial value used in uncontrolled mode                                  |
| `onChange`          | `((value: string) => void)`      | `undefined`                      | Callback invoked whenever the active value changes                       |
| `onSearch`          | `((query: string) => void)`      | `undefined`                      | Callback invoked on search                                               |
| `onClear`           | `(() => void)`                   | `undefined`                      | Callback invoked when the clear action empties the value                 |
| `onFocus`           | `(() => void)`                   | `undefined`                      | Callback invoked when the control receives focus                         |
| `onBlur`            | `(() => void)`                   | `undefined`                      | Callback invoked when the control loses focus                            |
| `placeholder`       | `string`                         | `"Search..."`                    | Hint text shown while the input value is empty                           |
| `shortcutHint`      | `string`                         | `"/"`                            | Configures shortcut hint behavior                                        |
| `showShortcutBadge` | `boolean`                        | `undefined`                      | Controls visibility of the shortcut badge                                |
| `recentQueries`     | `readonly string[]`              | `undefined`                      | Configures recent queries behavior                                       |
| `disabled`          | `boolean`                        | `undefined`                      | Disables interaction and applies muted visual styling when `true`        |
| `invalid`           | `boolean`                        | `undefined`                      | Applies error tone styling and `aria-invalid` semantics                  |
| `emphasis`          | `SurfaceEmphasis`                | `config.defaults.input.emphasis` | Surface emphasis tier controlling fill, border, and elevation weight     |
| `shape`             | `"rounded" \| "pill" \| "sharp"` | `config.defaults.input.shape`    | Corner geometry override (`rounded`, `pill`, or `sharp`)                 |
| `name`              | `string`                         | `undefined`                      | Form field or icon identifier name                                       |
| `id`                | `string`                         | Derived                          | Explicit element identifier used for label association and DOM targeting |
| `ariaLabel`         | `string`                         | `"Search"`                       | Accessible label exposed to assistive technologies                       |
| `testId`            | `string`                         | `undefined`                      | Stable `data-testid` selector for automated tests                        |
| `style`             | `PrimitiveStyle`                 | `undefined`                      | Inline style overrides merged onto the root element                      |
| `ref`               | `Ref<unknown>`                   | `undefined`                      | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/search-input/types/search_input_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `SearchInputModel` and behavior in `SearchInputController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.input`, `config.layout.zIndex`, `config.motion.durationScale`, `config.motion.reducedMotion`, `config.typography.baseSize`, `config.typography.fontFamily` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="combobox"`, `role="listbox"`, `role="option"`. `Escape` closes the list of recent searches, then clears the text, and is then left to a dialog around the field.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
