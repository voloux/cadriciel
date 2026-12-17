# `DataTable`

`DataTable` renders a virtualized data grid supporting multi-column sorting, row selection, inline filtering, pagination, pinned columns, expandable detail rows, and CSV export. Exported from `@voloux/ui` and `@voloux/ui/collections`.

## Usage

```tsx
import { DataTable } from "@voloux/ui/collections";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <DataTable columns={[]} rows={[]} getRowId={() => {}} />
    </VolouxProvider>
  );
}
```

## Props

| Name                    | Type                                                                        | Default          | Description                                                              |
| ----------------------- | --------------------------------------------------------------------------- | ---------------- | ------------------------------------------------------------------------ |
| `columns`               | `ReadonlyArray<DataTableColumn<T>>`                                         | Required         | Column definitions configuring headers, widths, and cell rendering       |
| `rows`                  | `readonly T[]`                                                              | Required         | Row dataset rendered by the table or collection                          |
| `getRowId`              | `(row: T) => string`                                                        | Required         | Configures get row id behavior                                           |
| `selectable`            | `boolean`                                                                   | `undefined`      | Configures selectable behavior                                           |
| `selectedRowIds`        | `readonly string[]`                                                         | `undefined`      | Configures selected row ids behavior                                     |
| `defaultSelectedRowIds` | `readonly string[]`                                                         | `undefined`      | Initial uncontrolled selected row ids                                    |
| `onSelectionChange`     | `((selectedIds: readonly string[]) => void)`                                | `undefined`      | Callback invoked on selection change                                     |
| `virtualizeColumns`     | `boolean`                                                                   | `undefined`      | Configures virtualize columns behavior                                   |
| `viewportWidth`         | `number`                                                                    | `800`            | Configures viewport width behavior                                       |
| `gridNavigation`        | `boolean`                                                                   | `undefined`      | Configures grid navigation behavior                                      |
| `onCellCommit`          | `((rowId: string, columnId: string, value: string) => void)`                | `undefined`      | Callback invoked on cell commit                                          |
| `onPasteCells`          | `\| (( edits: ReadonlyArray<{ readonly rowId: string; readonly columnId...` | `undefined`      | Callback invoked on paste cells                                          |
| `getSubRows`            | `((row: T) => readonly T[])`                                                | `undefined`      | Configures get sub rows behavior                                         |
| `filterable`            | `boolean`                                                                   | `undefined`      | Configures filterable behavior                                           |
| `filterPlaceholder`     | `string`                                                                    | `"Filter rows…"` | Configures filter placeholder behavior                                   |
| `filterValue`           | `string`                                                                    | `undefined`      | Configures filter value behavior                                         |
| `onFilterChange`        | `((value: string) => void)`                                                 | `undefined`      | Callback invoked on filter change                                        |
| `paginated`             | `boolean`                                                                   | `undefined`      | Configures paginated behavior                                            |
| `pageSize`              | `number`                                                                    | `undefined`      | Configures page size behavior                                            |
| `page`                  | `number`                                                                    | `undefined`      | Configures page behavior                                                 |
| `defaultPage`           | `number`                                                                    | `undefined`      | Initial uncontrolled page                                                |
| `onPageChange`          | `((page: number) => void)`                                                  | `undefined`      | Callback invoked on page change                                          |
| `renderExpandedRow`     | `((row: T) => ReactNode)`                                                   | `undefined`      | Configures render expanded row behavior                                  |
| `onExportCsv`           | `((csv: string) => void)`                                                   | `undefined`      | Callback invoked on export csv                                           |
| `reorderableColumns`    | `boolean`                                                                   | `undefined`      | Configures reorderable columns behavior                                  |
| `onColumnOrderChange`   | `((columnKeys: readonly string[]) => void)`                                 | `undefined`      | Callback invoked on column order change                                  |
| `onColumnWidthsChange`  | `((widths: Readonly<Record<string, number>>) => void)`                      | `undefined`      | Callback invoked on column widths change                                 |
| `reorderableRows`       | `boolean`                                                                   | `undefined`      | Configures reorderable rows behavior                                     |
| `onRowOrderChange`      | `((rowIds: readonly string[]) => void)`                                     | `undefined`      | Callback invoked on row order change                                     |
| `rowHeight`             | `number`                                                                    | `44`             | Configures row height behavior                                           |
| `viewportHeight`        | `number`                                                                    | `360`            | Configures viewport height behavior                                      |
| `ariaLabel`             | `string`                                                                    | `undefined`      | Accessible label exposed to assistive technologies                       |
| `id`                    | `string`                                                                    | `undefined`      | Explicit element identifier used for label association and DOM targeting |
| `testId`                | `string`                                                                    | `undefined`      | Stable `data-testid` selector for automated tests                        |
| `style`                 | `PrimitiveStyle`                                                            | `undefined`      | Inline style overrides merged onto the root element                      |
| `ref`                   | `Ref<unknown>`                                                              | `undefined`      | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/data-table/types/data_table_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `DataTableModel`, behavior in `DataTableController`, and style resolution in `DataTableStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.dragAndDrop`, `config.interaction.focusRing`, `config.interaction.gestures`, `config.interaction.resizing`, `config.layout.zIndex`, `config.motion.layoutTransitions` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="checkbox"`, `role="columnheader"`, `role="gridcell"`, `role="row"`, `role="rowgroup"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
