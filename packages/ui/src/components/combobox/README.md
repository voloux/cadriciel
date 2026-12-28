# `Combobox`

`Combobox` renders a filterable autocomplete combobox with keyboard navigation, optional on-the-fly option creation, loading state, and disabled option support. Exported from `@voloux/ui` and `@voloux/ui/selection`.

## Usage

```tsx
import { Combobox } from "@voloux/ui/selection";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Combobox options={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name             | Type                                                                        | Default                       | Description                                                                 |
| ---------------- | --------------------------------------------------------------------------- | ----------------------------- | --------------------------------------------------------------------------- |
| `options`        | `readonly ComboboxOption[]`                                                 | Required                      | Selectable option definitions rendered by the control                       |
| `value`          | `string`                                                                    | `props.defaultValue`          | Controlled value of the component                                           |
| `defaultValue`   | `string`                                                                    | `undefined`                   | Initial value used in uncontrolled mode                                     |
| `onChange`       | `((value: string) => void)`                                                 | `undefined`                   | Callback invoked whenever the active value changes                          |
| `onLoadOptions`  | `\| ((query: string, signal: AbortSignal) => Promise<readonly ComboboxO...` | `undefined`                   | Finds options for the text, listed as returned; rejecting shows `errorSlot` |
| `debounceMs`     | `number`                                                                    | `180`                         | Configures debounce ms behavior                                             |
| `placeholder`    | `string`                                                                    | `"Search options..."`         | Hint text shown while the input value is empty                              |
| `disabled`       | `boolean`                                                                   | `undefined`                   | Disables interaction and applies muted visual styling when `true`           |
| `creatable`      | `boolean`                                                                   | `undefined`                   | Configures creatable behavior                                               |
| `onCreateOption` | `((query: string) => void)`                                                 | `undefined`                   | Callback invoked on create option                                           |
| `loading`        | `boolean`                                                                   | `undefined`                   | Displays loading feedback and suppresses duplicate activation while pending |
| `shape`          | `"rounded" \| "pill" \| "sharp"`                                            | `config.defaults.input.shape` | Corner geometry override (`rounded`, `pill`, or `sharp`)                    |
| `emptyMessage`   | `string`                                                                    | `messages.noResults`          | Configures empty message behavior                                           |
| `loadingSlot`    | `ReactNode`                                                                 | `(`                           | Configures loading slot behavior                                            |
| `emptySlot`      | `ReactNode`                                                                 | `(`                           | Configures empty slot behavior                                              |
| `errorSlot`      | `((error: unknown, retry: () => void) => ReactNode)`                        | `undefined`                   | Configures error slot behavior                                              |
| `ariaLabel`      | `string`                                                                    | Derived                       | Accessible label exposed to assistive technologies                          |
| `id`             | `string`                                                                    | Derived                       | Explicit element identifier used for label association and DOM targeting    |
| `testId`         | `string`                                                                    | `undefined`                   | Stable `data-testid` selector for automated tests                           |
| `style`          | `PrimitiveStyle`                                                            | `undefined`                   | Inline style overrides merged onto the root element                         |
| `ref`            | `Ref<unknown>`                                                              | `undefined`                   | Forwarded reference to the underlying host element                          |

_Source: `packages/ui/src/components/combobox/types/combobox_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ComboboxModel` and behavior in `ComboboxController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.input`, `config.interaction.haptics`, `config.layout.zIndex`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Typed text:** The text only searches the options. A field that is left shows the chosen option again, or nothing if none is chosen. With `creatable`, a new option is made by choosing its "Create" row.
- **Loaded options:** `onLoadOptions` gets an empty text until something is typed, also while an option is chosen. Return every option then, or the most likely ones.
- **Accessibility and keyboard support:** Automatically exposes `role="alert"`, `role="combobox"`, `role="listbox"`, `role="option"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
