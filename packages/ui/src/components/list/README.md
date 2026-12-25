# `List`

`List` renders a windowed vertical or horizontal list supporting grouped sections, inset styling, pull-to-refresh indicators, infinite scroll callbacks, and custom empty states. Exported from `@voloux/ui` and `@voloux/ui/collections`.

## Usage

```tsx
import { List } from "@voloux/ui/collections";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <List renderItem={() => {}} />
    </VolouxProvider>
  );
}
```

## Props

| Name                  | Type                                          | Default                                     | Description                                                                                                                                                                   |
| --------------------- | --------------------------------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `items`               | `readonly T[]`                                | `undefined`                                 | Collection of data items rendered by the component                                                                                                                            |
| `sections`            | `ReadonlyArray<ListSection<T>>`               | `undefined`                                 | Groups of rows with a title that stays in view while its rows scroll                                                                                                          |
| `itemHeight`          | `number`                                      | One line of text (`48` at the default size) | Height of a row, or width of an item in a horizontal list. Lists of up to 50 rows let taller rows grow. Longer lists only render the rows in view, which all have this height |
| `viewportHeight`      | `number`                                      | `undefined`                                 | Height of the scroll area. Without it, a list is as tall as its rows, up to 320 pixels                                                                                        |
| `overscan`            | `number`                                      | `3`                                         | Rows rendered above and below the ones in view of a long list                                                                                                                 |
| `horizontal`          | `boolean`                                     | `undefined`                                 | Configures horizontal behavior                                                                                                                                                |
| `inset`               | `boolean`                                     | `undefined`                                 | Configures inset behavior                                                                                                                                                     |
| `selectionMode`       | `SelectionMode`                               | `"none"`                                    | Lets rows be selected with a press, `Enter`, or `Space`, also in sections                                                                                                     |
| `selectedKeys`        | `readonly string[]`                           | `[]`                                        | Configures selected keys behavior                                                                                                                                             |
| `defaultSelectedKeys` | `readonly string[]`                           | `[]`                                        | Initial uncontrolled selected keys                                                                                                                                            |
| `onSelectionChange`   | `((selectedKeys: readonly string[]) => void)` | `undefined`                                 | Callback invoked on selection change                                                                                                                                          |
| `refreshing`          | `boolean`                                     | `undefined`                                 | Configures refreshing behavior                                                                                                                                                |
| `onRefresh`           | `(() => void)`                                | `undefined`                                 | Callback invoked on refresh                                                                                                                                                   |
| `onEndReached`        | `(() => void)`                                | `undefined`                                 | Callback invoked on end reached                                                                                                                                               |
| `endReachedThreshold` | `number`                                      | `48`                                        | Configures end reached threshold behavior                                                                                                                                     |
| `getItemKey`          | `((item: T, index: number) => string)`        | `undefined`                                 | Configures get item key behavior                                                                                                                                              |
| `renderItem`          | `(item: T, index: number) => ReactNode`       | Required                                    | Configures render item behavior                                                                                                                                               |
| `emptyState`          | `ReactNode`                                   | `undefined`                                 | Configures empty state behavior                                                                                                                                               |
| `ariaLabel`           | `string`                                      | `undefined`                                 | Accessible label exposed to assistive technologies                                                                                                                            |
| `id`                  | `string`                                      | `undefined`                                 | Explicit element identifier used for label association and DOM targeting                                                                                                      |
| `testId`              | `string`                                      | `undefined`                                 | Stable `data-testid` selector for automated tests                                                                                                                             |
| `style`               | `PrimitiveStyle`                              | `undefined`                                 | Inline style overrides merged onto the root element                                                                                                                           |
| `ref`                 | `Ref<unknown>`                                | `undefined`                                 | Forwarded reference to the underlying host element                                                                                                                            |

_Source: `packages/ui/src/components/list/types/list_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ListModel`, behavior in `ListController`, and style resolution in `ListStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Row heights follow the text size, spacing, and density of the theme. Reads `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.overlineTransform`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** A list with a `selectionMode` is a `listbox` with one tab stop: its selected row, or the row it was left from. The arrow keys, `Home`, and `End` move through all rows, also those that are not rendered yet, and `Shift` extends the selection. Controls inside of a row keep their own keys and presses.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
