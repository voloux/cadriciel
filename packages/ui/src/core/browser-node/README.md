# Core Module: `Browser Node`

Tells the elements of a browser from the views of React Native, and an element's own events from those of the controls and panels inside of it. Exported from `@voloux/ui/core`.

## Usage

Refs of shared components hold an element in a browser and a view on React Native. Views are instances of the global `HTMLElement` there since version 0.82, but have no `querySelector`, `addEventListener`, `style`, or `getAttribute`. Check a node with the guard before using it as an element:

```ts
import { BrowserNodeGuard } from "@voloux/ui/core";

export function hasButton(node: unknown): boolean {
  return BrowserNodeGuard.isElement(node) && node.querySelector("button") !== null;
}
```

An element that reacts to presses also hears those on a button inside of it. `React` even passes on the events of a menu that is drawn at the end of the page. `NestedEventGuard` tells them apart:

```ts
import { NestedEventGuard } from "@voloux/ui/core";

export function handleRowClick(event: object, openRow: () => void): void {
  if (!NestedEventGuard.isFromControl(event)) {
    openRow();
  }
}
```

## Public Exports

| Export             | Category | Role                                                                            |
| ------------------ | -------- | ------------------------------------------------------------------------------- |
| `BrowserNodeGuard` | Helper   | `isNode`, `isElement`, `isHtmlElement`, and `isDocument` for nodes of a browser |
| `NestedEventGuard` | Helper   | `isFromControl` and `isFromPanel` for events that an element hears              |

_Source: `packages/ui/src/core/browser-node/index.ts`._

## Responsibilities

- **Every version of React Native:** Answers `false` for views and their document, whether they are plain objects (before 0.82) or instances of `HTMLElement`.
- **Other windows:** Asks the window that a node belongs to, so nodes in frames and in windows that the app has opened are recognized as well.
- **Controls and panels:** `isFromControl` answers `true` for links, buttons, fields, labels, and everything else inside of the element that takes the focus, and for open panels. `isFromPanel` answers `true` only for panels, such as a menu or a calendar, whether they are drawn next to their control or at the end of the page.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
