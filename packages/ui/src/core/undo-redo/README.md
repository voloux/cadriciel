# Core Module: `UndoRedo`

Maintains bounded undo and redo history stacks with deterministic state snapshots. Exported from `@voloux/ui/core`.

## Usage

```ts
import { UndoRedoController, UndoRedoModel } from "@voloux/ui/core";
```

## Public Exports

| Export               | Category   |
| -------------------- | ---------- |
| `UndoRedoController` | Controller |
| `UndoRedoModel`      | Model      |

_Source: `packages/ui/src/core/undo-redo/index.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `UndoRedoModel` and behavior in `UndoRedoController` under unidirectional `MVC` layer rules.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
