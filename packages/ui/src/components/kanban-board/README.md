# `KanbanBoard`

`KanbanBoard` renders a multi-column workflow board supporting card movement across columns, WIP limit indicators, and semantic card tones. Exported from `@voloux/ui` and `@voloux/ui/collections`.

## Usage

```tsx
import { KanbanBoard } from "@voloux/ui/collections";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <KanbanBoard columns={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name           | Type                                            | Default     | Description                                                              |
| -------------- | ----------------------------------------------- | ----------- | ------------------------------------------------------------------------ |
| `columns`      | `readonly KanbanColumn[]`                       | Required    | The columns with their titles and cards, from start to end               |
| `onMoveCard`   | `((event: KanbanMoveEvent) => void)`            | `undefined` | Callback invoked on move card                                            |
| `onMoveColumn` | `((columnId: string, toIndex: number) => void)` | `undefined` | Callback invoked on move column                                          |
| `ariaLabel`    | `string`                                        | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`           | `string`                                        | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`       | `string`                                        | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`        | `PrimitiveStyle`                                | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`          | `Ref<unknown>`                                  | `undefined` | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/kanban-board/types/kanban_board_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `KanbanBoardModel`, behavior in `KanbanBoardController`, and style resolution in `KanbanBoardStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.dragAndDrop`, `config.interaction.focusRing`, `config.interaction.gestures`, `config.layout.direction`, `config.motion.reducedMotion`, `config.typography.fontFamily` from the active `VolouxProvider` context.
- **Dragging:** Scrolls sideways for as long as a card or a column is held within `interaction.dragAndDrop.autoScrollEdgePx` of an edge. On React Native, this needs version 0.82 or later.
- **Accessibility and keyboard support:** Automatically exposes `role="list"`, `role="region"`, `role="status"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
