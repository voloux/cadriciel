# `MultiSelect`

`MultiSelect` renders a searchable multi-option dropdown with removable selection chips, chip overflow summarization, select-all/clear actions, and min/max count constraints. Exported from `@voloux/ui` and `@voloux/ui/selection`.

## Usage

```tsx
import { MultiSelect } from "@voloux/ui/selection";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <MultiSelect options={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name                | Type                                                                        | Default                      | Description                                                                 |
| ------------------- | --------------------------------------------------------------------------- | ---------------------------- | --------------------------------------------------------------------------- |
| `options`           | `readonly MultiSelectOption[]`                                              | Required                     | Selectable option definitions rendered by the control                       |
| `value`             | `readonly string[]`                                                         | Derived                      | Controlled value of the component                                           |
| `defaultValue`      | `readonly string[]`                                                         | `undefined`                  | Initial value used in uncontrolled mode                                     |
| `onChange`          | `((values: readonly string[]) => void)`                                     | `undefined`                  | Callback invoked whenever the active value changes                          |
| `onLoadOptions`     | `\| ((query: string, signal: AbortSignal) => Promise<readonly MultiSele...` | `undefined`                  | Finds the options for a typed text, see below                               |
| `debounceMs`        | `number`                                                                    | `180`                        | Configures debounce ms behavior                                             |
| `creatable`         | `boolean`                                                                   | `undefined`                  | Configures creatable behavior                                               |
| `onCreateOption`    | `((query: string) => void)`                                                 | `undefined`                  | Callback invoked on create option                                           |
| `loading`           | `boolean`                                                                   | `undefined`                  | Displays loading feedback and suppresses duplicate activation while pending |
| `loadingSlot`       | `ReactNode`                                                                 | `(`                          | Configures loading slot behavior                                            |
| `emptySlot`         | `ReactNode`                                                                 | `(`                          | Configures empty slot behavior                                              |
| `errorSlot`         | `((error: unknown, retry: () => void) => ReactNode)`                        | `undefined`                  | Configures error slot behavior                                              |
| `placeholder`       | `string`                                                                    | `"Select options..."`        | Hint text shown while the input value is empty                              |
| `searchPlaceholder` | `string`                                                                    | `messages.searchPlaceholder` | Configures search placeholder behavior                                      |
| `searchable`        | `boolean`                                                                   | `true`                       | Configures searchable behavior                                              |
| `maxVisibleChips`   | `number`                                                                    | `3`                          | Configures max visible chips behavior                                       |
| `selectAllLabel`    | `string`                                                                    | `"Select all"`               | Configures select all label behavior                                        |
| `clearLabel`        | `string`                                                                    | `messages.clear`             | Configures clear label behavior                                             |
| `emptyText`         | `string`                                                                    | `messages.noResults`         | Configures empty text behavior                                              |
| `min`               | `number`                                                                    | `undefined`                  | Minimum allowed numeric value                                               |
| `max`               | `number`                                                                    | `undefined`                  | Maximum allowed numeric value                                               |
| `disabled`          | `boolean`                                                                   | `undefined`                  | Disables interaction and applies muted visual styling when `true`           |
| `tone`              | `SemanticTone`                                                              | `"brand"`                    | Semantic color ramp applied to background, border, and foreground tokens    |
| `ariaLabel`         | `string`                                                                    | `"Options"`                  | Accessible label exposed to assistive technologies                          |
| `id`                | `string`                                                                    | `undefined`                  | Explicit element identifier used for label association and DOM targeting    |
| `testId`            | `string`                                                                    | `undefined`                  | Stable `data-testid` selector for automated tests                           |
| `style`             | `PrimitiveStyle`                                                            | `undefined`                  | Inline style overrides merged onto the root element                         |
| `ref`               | `Ref<unknown>`                                                              | `undefined`                  | Forwarded reference to the underlying host element                          |

_Source: `packages/ui/src/components/multi-select/types/multi_select_props.ts`._

## Options from a server

`onLoadOptions` gets the typed text (an empty one when the list opens) and an `AbortSignal` that ends outdated requests. The options that it returns are listed as they are, without a further search in their labels. Chosen options stay chosen and keep their chips while other options are listed. They also count for `min` and `max`. Pass the options of the values that are chosen from the start in `options`, so that their chips have a label.

```tsx
<MultiSelect
  defaultValue={["ada"]}
  options={[{ value: "ada", label: "Ada Lovelace" }]}
  onLoadOptions={async (query, signal) => {
    const response = await fetch(`/people?search=${encodeURIComponent(query)}`, { signal });
    return (await response.json()) as readonly MultiSelectOption[];
  }}
/>
```

## Responsibilities

- **Architecture and state:** Separates state in `MultiSelectModel` and behavior in `MultiSelectController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.input`, `config.interaction.focusRing`, `config.interaction.haptics`, `config.layout.zIndex`, `config.typography.fontFamily`, `config.typography.roles` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="alert"`, `role="combobox"`, `role="listbox"`, `role="option"`. The arrow keys, `Enter`, and `Space` open the list from the button. `Enter` and `Space` then tick the highlighted option and leave the list open. Typed text goes to the search field, or to the next match without one. `Backspace` and `Delete` on the button of a chip remove that chip.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
