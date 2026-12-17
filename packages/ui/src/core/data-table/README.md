# Core Module: `DataTable`

Implements headless table sorting, filtering, column width tracking, bulk row selection, and formula-safe CSV export. Exported from `@voloux/ui/core`.

## Usage

```ts
import { DataTableController, DataTableModel } from "@voloux/ui/core";
```

## Public Exports

| Export                | Category   |
| --------------------- | ---------- |
| `DataTableController` | Controller |
| `DataTableModel`      | Model      |

_Source: `packages/ui/src/core/data-table/index.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `DataTableModel` and behavior in `DataTableController` under unidirectional `MVC` layer rules.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
