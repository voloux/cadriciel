# Core Module: `RovingFocus`

Implements WAI-`ARIA` roving tabindex navigation with horizontal, vertical, grid, wrap, and `RTL` awareness. Exported from `@voloux/ui/core`.

## Usage

```ts
import { RovingFocusController, RovingFocusModel } from "@voloux/ui/core";
```

## Public Exports

| Export                  | Category   |
| ----------------------- | ---------- |
| `RovingFocusController` | Controller |
| `RovingFocusModel`      | Model      |

_Source: `packages/ui/src/core/roving-focus/index.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `RovingFocusModel` and behavior in `RovingFocusController` under unidirectional `MVC` layer rules.
- **Accessibility and keyboard support:** Automatically handles `ArrowDown`, `ArrowLeft`, `ArrowRight`, `ArrowUp`, `End`, `Home` keyboard interactions.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
