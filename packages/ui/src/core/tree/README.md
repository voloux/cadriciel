# Core Module: `Tree`

Manages hierarchical tree node expansion, sibling expansion, keyboard traversal, and lazy child loading state. Exported from `@voloux/ui/core`.

## Usage

```ts
import { TreeController, TreeModel } from "@voloux/ui/core";
```

## Public Exports

| Export           | Category   |
| ---------------- | ---------- |
| `TreeController` | Controller |
| `TreeModel`      | Model      |

_Source: `packages/ui/src/core/tree/index.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `TreeModel` and behavior in `TreeController` under unidirectional `MVC` layer rules.
- **Accessibility and keyboard support:** Automatically handles `ArrowDown`, `ArrowLeft`, `ArrowRight`, `ArrowUp`, `End`, `Home` keyboard interactions.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
