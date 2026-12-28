# `FilterBar`

`FilterBar` renders a faceted filter toolbar combining free-text search, saved views, operator-based filter builders, and removable active filter tokens. Exported from `@voloux/ui` and `@voloux/ui/collections`.

## Usage

```tsx
import { FilterBar } from "@voloux/ui/collections";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <FilterBar facets={[]} activeFilters={[]} onChange={() => {}} />
    </VolouxProvider>
  );
}
```

## Props

| Name                | Type                                             | Default                      | Description                                                              |
| ------------------- | ------------------------------------------------ | ---------------------------- | ------------------------------------------------------------------------ |
| `facets`            | `readonly FilterFacet[]`                         | Required                     | Configures facets behavior                                               |
| `activeFilters`     | `readonly ActiveFilter[]`                        | Required                     | Configures active filters behavior                                       |
| `onChange`          | `(nextFilters: readonly ActiveFilter[]) => void` | Required                     | Callback invoked whenever the active value changes                       |
| `searchQuery`       | `string`                                         | `""`                         | Configures search query behavior                                         |
| `onSearchChange`    | `((query: string) => void)`                      | `undefined`                  | Callback invoked on search change                                        |
| `searchPlaceholder` | `string`                                         | `messages.searchPlaceholder` | Configures search placeholder behavior                                   |
| `savedViews`        | `readonly SavedFilterView[]`                     | `undefined`                  | Configures saved views behavior                                          |
| `activeViewId`      | `string`                                         | `undefined`                  | Configures active view id behavior                                       |
| `onSelectView`      | `((view: SavedFilterView) => void)`              | `undefined`                  | Callback invoked on select view                                          |
| `ariaLabel`         | `string`                                         | `"Filter toolbar"`           | Accessible label exposed to assistive technologies                       |
| `id`                | `string`                                         | `undefined`                  | Explicit element identifier used for label association and DOM targeting |
| `testId`            | `string`                                         | `undefined`                  | Stable `data-testid` selector for automated tests                        |
| `style`             | `PrimitiveStyle`                                 | `undefined`                  | Inline style overrides merged onto the root element                      |
| `ref`               | `Ref<unknown>`                                   | `undefined`                  | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/filter-bar/types/filter_bar_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `FilterBarModel`, behavior in `FilterBarController`, and style resolution in `FilterBarStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.focusRing`, `config.layout.direction`, `config.layout.zIndex`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="group"`, `role="listbox"`, `role="option"`, `role="toolbar"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
