# Core Module: `Typeahead`

Matches incremental printable character prefixes against selectable item labels with automatic reset timers. Exported from `@voloux/ui/core`.

## Usage

```ts
import { TypeaheadController, TypeaheadModel } from "@voloux/ui/core";
```

## Public Exports

| Export                | Category   |
| --------------------- | ---------- |
| `TypeaheadController` | Controller |
| `TypeaheadModel`      | Model      |

_Source: `packages/ui/src/core/typeahead/index.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `TypeaheadModel` and behavior in `TypeaheadController` under unidirectional `MVC` layer rules.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
