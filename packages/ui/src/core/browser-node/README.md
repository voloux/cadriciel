# Core Module: `Browser Node`

Tells the elements of a browser from the views of React Native. Exported from `@voloux/ui/core`.

## Usage

Refs of shared components hold an element in a browser and a view on React Native. Views are instances of the global `HTMLElement` there since version 0.82, but have no `querySelector`, `addEventListener`, `style`, or `getAttribute`. Check a node with the guard before using it as an element:

```ts
import { BrowserNodeGuard } from "@voloux/ui/core";

export function hasButton(node: unknown): boolean {
  return BrowserNodeGuard.isElement(node) && node.querySelector("button") !== null;
}
```

## Public Exports

| Export             | Category | Role                                                                            |
| ------------------ | -------- | ------------------------------------------------------------------------------- |
| `BrowserNodeGuard` | Helper   | `isNode`, `isElement`, `isHtmlElement`, and `isDocument` for nodes of a browser |

_Source: `packages/ui/src/core/browser-node/index.ts`._

## Responsibilities

- **Every version of React Native:** Answers `false` for views and their document, whether they are plain objects (before 0.82) or instances of `HTMLElement`.
- **Other windows:** Asks the window that a node belongs to, so nodes in frames and in windows that the app has opened are recognized as well.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
