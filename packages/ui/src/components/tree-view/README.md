# `TreeView`

`TreeView` renders a hierarchical tree explorer with expandable branches, single- or multi-node selection, disabled nodes, and optional indentation guides. Exported from `@voloux/ui` and `@voloux/ui/collections`.

## Usage

```tsx
import { TreeView } from "@voloux/ui/collections";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <TreeView nodes={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name                 | Type                                                                        | Default       | Description                                                              |
| -------------------- | --------------------------------------------------------------------------- | ------------- | ------------------------------------------------------------------------ |
| `nodes`              | `readonly TreeViewNode[]`                                                   | Required      | Hierarchical tree node collection                                        |
| `selectedIds`        | `readonly string[]`                                                         | `undefined`   | Configures selected ids behavior                                         |
| `defaultSelectedIds` | `readonly string[]`                                                         | `undefined`   | Initial uncontrolled selected ids                                        |
| `onSelect`           | `((nextSelectedIds: readonly string[], nodeId: string) => void)`            | `undefined`   | Callback invoked when an item or option is selected                      |
| `selectable`         | `boolean`                                                                   | `undefined`   | Configures selectable behavior                                           |
| `multiple`           | `boolean`                                                                   | `undefined`   | Configures multiple behavior                                             |
| `expandedIds`        | `readonly string[]`                                                         | `undefined`   | Configures expanded ids behavior                                         |
| `defaultExpandedIds` | `readonly string[]`                                                         | `undefined`   | Initial uncontrolled expanded ids                                        |
| `onExpandedChange`   | `((nextExpandedIds: readonly string[]) => void)`                            | `undefined`   | Callback invoked on expanded change                                      |
| `onLoadChildren`     | `((node: TreeViewNode) => Promise<readonly TreeViewNode[]>)`                | `undefined`   | Callback invoked on load children                                        |
| `showIndentGuides`   | `boolean`                                                                   | `undefined`   | Controls visibility of the indent guides                                 |
| `draggable`          | `boolean`                                                                   | `undefined`   | Configures draggable behavior                                            |
| `onMoveNode`         | `\| ((move: { readonly nodeId: string; readonly targetId: string; reado...` | `undefined`   | Callback invoked on move node                                            |
| `ariaLabel`          | `string`                                                                    | `"Tree view"` | Accessible label exposed to assistive technologies                       |
| `id`                 | `string`                                                                    | `undefined`   | Explicit element identifier used for label association and DOM targeting |
| `testId`             | `string`                                                                    | `undefined`   | Stable `data-testid` selector for automated tests                        |
| `style`              | `PrimitiveStyle`                                                            | `undefined`   | Inline style overrides merged onto the root element                      |
| `ref`                | `Ref<unknown>`                                                              | `undefined`   | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/tree-view/types/tree_view_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `TreeViewModel`, behavior in `TreeViewController`, style resolution in `TreeViewStyleResolver`, and output serialization in `TreeView` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.dragAndDrop`, `config.interaction.focusRing`, `config.interaction.gestures`, `config.motion.layoutTransitions`, `config.motion.reducedMotion`, `config.typography.fontFamily` from the active `VolouxProvider` context.
- **Moving nodes:** A closed branch opens when a node is held over it, or moved into it with Alt and an arrow key. With `expandedIds`, `onExpandedChange` asks the app to open it.
- **Accessibility and keyboard support:** Automatically exposes `role="group"`, `role="status"`, `role="tree"`, `role="treeitem"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
