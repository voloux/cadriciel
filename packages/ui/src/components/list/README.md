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

| Name                  | Type                                          | Default     | Description                                                              |
| --------------------- | --------------------------------------------- | ----------- | ------------------------------------------------------------------------ |
| `items`               | `readonly T[]`                                | `undefined` | Collection of data items rendered by the component                       |
| `sections`            | `ReadonlyArray<ListSection<T>>`               | `undefined` | Configures sections behavior                                             |
| `itemHeight`          | `number`                                      | `48`        | Configures item height behavior                                          |
| `viewportHeight`      | `number`                                      | `320`       | Configures viewport height behavior                                      |
| `overscan`            | `number`                                      | `3`         | Configures overscan behavior                                             |
| `horizontal`          | `boolean`                                     | `undefined` | Configures horizontal behavior                                           |
| `inset`               | `boolean`                                     | `undefined` | Configures inset behavior                                                |
| `selectionMode`       | `SelectionMode`                               | `"none"`    | Configures selection mode behavior                                       |
| `selectedKeys`        | `readonly string[]`                           | `[]`        | Configures selected keys behavior                                        |
| `defaultSelectedKeys` | `readonly string[]`                           | `[]`        | Initial uncontrolled selected keys                                       |
| `onSelectionChange`   | `((selectedKeys: readonly string[]) => void)` | `undefined` | Callback invoked on selection change                                     |
| `refreshing`          | `boolean`                                     | `undefined` | Configures refreshing behavior                                           |
| `onRefresh`           | `(() => void)`                                | `undefined` | Callback invoked on refresh                                              |
| `onEndReached`        | `(() => void)`                                | `undefined` | Callback invoked on end reached                                          |
| `endReachedThreshold` | `number`                                      | `48`        | Configures end reached threshold behavior                                |
| `getItemKey`          | `((item: T, index: number) => string)`        | `undefined` | Configures get item key behavior                                         |
| `renderItem`          | `(item: T, index: number) => ReactNode`       | Required    | Configures render item behavior                                          |
| `emptyState`          | `ReactNode`                                   | `undefined` | Configures empty state behavior                                          |
| `ariaLabel`           | `string`                                      | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`                  | `string`                                      | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`              | `string`                                      | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`               | `PrimitiveStyle`                              | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`                 | `Ref<unknown>`                                | `undefined` | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/list/types/list_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ListModel`, behavior in `ListController`, and style resolution in `ListStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="listitem"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
