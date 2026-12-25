# `SortableList`

`SortableList` renders a reorderable collection supporting pointer drag and accessible keyboard reordering in vertical or horizontal orientations. Exported from `@voloux/ui` and `@voloux/ui/collections`.

## Usage

```tsx
import { SortableList } from "@voloux/ui/collections";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <SortableList items={[]} onReorder={() => {}} />
    </VolouxProvider>
  );
}
```

## Props

| Name          | Type                                                                      | Default     | Description                                                              |
| ------------- | ------------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------ |
| `items`       | `readonly SortableItem[]`                                                 | Required    | Collection of data items rendered by the component                       |
| `onReorder`   | `(items: readonly SortableItem[], fromIndex: number, toIndex: number)...` | Required    | Callback invoked on reorder                                              |
| `orientation` | `"vertical" \| "horizontal"`                                              | `undefined` | Layout axis (`horizontal` or `vertical`)                                 |
| `ariaLabel`   | `string`                                                                  | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`          | `string`                                                                  | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`      | `string`                                                                  | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`       | `PrimitiveStyle`                                                          | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`         | `Ref<unknown>`                                                            | `undefined` | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/sortable-list/types/sortable_list_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `SortableListModel`, behavior in `SortableListController`, and style resolution in `SortableListStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.dragAndDrop`, `config.interaction.focusRing`, `config.interaction.gestures`, `config.layout.direction`, `config.motion.reducedMotion`, `config.typography.fontFamily` from the active `VolouxProvider` context.
- **Narrow containers:** Continues a horizontal list in the next row as soon as its items have no room for their words, and drops items into any of the rows.
- **Dragging:** A list that scrolls does so for as long as an item is held within `interaction.dragAndDrop.autoScrollEdgePx` of an edge. On React Native, this needs version 0.82 or later.
- **Accessibility and keyboard support:** Automatically exposes `role="list"`, `role="status"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
