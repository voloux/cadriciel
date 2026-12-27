# `DataTable`

`DataTable` renders a data grid with multi-column sorting, row selection, filtering, pagination, pinned columns, nested rows, expandable details, spreadsheet-like editing, and CSV export. Long and wide tables render only what is in view. Exported from `@voloux/ui` and `@voloux/ui/collections`.

## Usage

```tsx
import { DataTable } from "@voloux/ui/collections";
import { VolouxProvider } from "@voloux/ui/surface";

const ORDERS = [
  { id: "1042", customer: "Ada Lovelace", total: 120 },
  { id: "1043", customer: "Grace Hopper", total: 86 },
];

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <DataTable
        columns={[
          { id: "customer", header: "Customer" },
          { id: "total", header: "Total" },
        ]}
        getRowId={(order) => order.id}
        rows={ORDERS}
      />
    </VolouxProvider>
  );
}
```

## Props

| Name                    | Type                                                         | Default              | Description                                                                                |
| ----------------------- | ------------------------------------------------------------ | -------------------- | ------------------------------------------------------------------------------------------ |
| `columns`               | `ReadonlyArray<DataTableColumn<T>>`                          | Required             | Columns with their header, width, alignment, pinning, and cell content                     |
| `rows`                  | `readonly T[]`                                               | Required             | The data, one object per row                                                               |
| `getRowId`              | `(row: T) => string`                                         | Required             | Returns a stable, unique identifier for a row                                              |
| `selectable`            | `boolean`                                                    | `undefined`          | Adds a check box to every row and one for all rows to the header                           |
| `selectedRowIds`        | `readonly string[]`                                          | `undefined`          | Identifiers of the selected rows, when the app keeps the selection                         |
| `defaultSelectedRowIds` | `readonly string[]`                                          | `undefined`          | Rows that are selected at first                                                            |
| `onSelectionChange`     | `((selectedIds: readonly string[]) => void)`                 | `undefined`          | Called with the identifiers of all selected rows                                           |
| `virtualizeColumns`     | `boolean`                                                    | more than 20 columns | Whether only the columns in view are rendered                                              |
| `viewportWidth`         | `number`                                                     | `800`                | Width that is assumed until the table has been measured, for example on the server         |
| `gridNavigation`        | `boolean`                                                    | `undefined`          | Makes cells the target of the arrow keys, with ranges, editing, copy, and paste            |
| `onCellCommit`          | `((rowId: string, columnId: string, value: string) => void)` | `undefined`          | Called once with the text of a cell when its edit is committed                             |
| `onPasteCells`          | `((edits: readonly DataTableCellEdit[]) => void)`            | `undefined`          | Called with all cells of a pasted block. Without it, `onCellCommit` is called for each one |
| `getSubRows`            | `((row: T) => readonly T[] \| undefined)`                    | `undefined`          | Returns the nested rows of a row and turns the table into a tree                           |
| `filterable`            | `boolean`                                                    | `undefined`          | Shows a search field above the table                                                       |
| `filterPlaceholder`     | `string`                                                     | `"Filter rows…"`     | Hint inside of the search field                                                            |
| `filterValue`           | `string`                                                     | `undefined`          | Text to filter by, when the app keeps it                                                   |
| `onFilterChange`        | `((value: string) => void)`                                  | `undefined`          | Called with the text of the search field                                                   |
| `paginated`             | `boolean`                                                    | `undefined`          | Splits the rows into pages                                                                 |
| `pageSize`              | `number`                                                     | `20`                 | Number of rows on a page                                                                   |
| `page`                  | `number`                                                     | `undefined`          | The page to show, when the app keeps it                                                    |
| `defaultPage`           | `number`                                                     | `1`                  | The page that is shown at first                                                            |
| `onPageChange`          | `((page: number) => void)`                                   | `undefined`          | Called with the number of the new page                                                     |
| `renderExpandedRow`     | `((row: T) => ReactNode)`                                    | `undefined`          | Details that a row shows below its cells once it is opened                                 |
| `onExportCsv`           | `((csv: string) => void)`                                    | `undefined`          | Called with the filtered and sorted rows as CSV. Adds the export button                    |
| `reorderableColumns`    | `boolean`                                                    | `undefined`          | Lets people move columns by dragging their headers                                         |
| `onColumnOrderChange`   | `((columnKeys: readonly string[]) => void)`                  | `undefined`          | Called with the identifiers of the columns in their new order                              |
| `onColumnWidthsChange`  | `((widths: Readonly<Record<string, number>>) => void)`       | `undefined`          | Called with the widths of all columns that were resized                                    |
| `reorderableRows`       | `boolean`                                                    | `undefined`          | Lets people move rows by their grip                                                        |
| `onRowOrderChange`      | `((rowIds: readonly string[]) => void)`                      | `undefined`          | Called with the identifiers of the rows in their new order                                 |
| `rowHeight`             | `number`                                                     | from the theme       | Least height of a row. Rows of tables with more than 50 rows are exactly this tall         |
| `viewportHeight`        | `number`                                                     | `360`                | Most height of the scrolling part. Shorter tables are as tall as their rows                |
| `ariaLabel`             | `string`                                                     | `undefined`          | Accessible label exposed to assistive technologies                                         |
| `id`                    | `string`                                                     | `undefined`          | Explicit element identifier used for label association and DOM targeting                   |
| `testId`                | `string`                                                     | `undefined`          | Stable `data-testid` selector for automated tests                                          |
| `style`                 | `PrimitiveStyle`                                             | `undefined`          | Styles of the table. With a `height`, the rows fill the room that is left                  |
| `ref`                   | `Ref<unknown>`                                               | `undefined`          | Forwarded reference to the underlying host element                                         |

_Source: `packages/ui/src/components/data-table/types/data_table_props.ts`._

## Keyboard

The table is one Tab stop, next to its header buttons and check boxes. With `gridNavigation`, or with nested rows:

| Key                             | With `gridNavigation`                                              | Nested rows without it           |
| ------------------------------- | ------------------------------------------------------------------ | -------------------------------- |
| Arrow keys                      | Move by one cell. On the first cell, open and close nested rows    | Move by one row, open, and close |
| `Home`, `End`                   | First or last cell of the row, with `Ctrl` or `Cmd` of the table   | First or last row                |
| `Page Up`, `Page Down`          | Move by what fits into view                                        | Move by what fits into view      |
| `Shift` and a key that moves    | Extends the range                                                  |                                  |
| `Enter`, `F2`                   | Edits the cell, or goes to the button or field inside of it        | `Enter` opens or closes the row  |
| `Enter`, `Tab` while editing    | Commits, `Tab` moves on to the next cell                           |                                  |
| `Escape`                        | Leaves the editor without a change, or the button or field         |                                  |
| `Space`                         | Selects the row                                                    | Selects the row                  |
| `Ctrl` or `Cmd` with `A`        | Selects all rows                                                   | Selects all rows                 |
| `Ctrl` or `Cmd` with `C` or `V` | Copies the range as text for spreadsheets, or pastes from the cell |                                  |

Hold `Shift` while pressing headers to sort by several columns, and `Alt` with an arrow key to move a row by its grip or a column by its header.

## Responsibilities

- **Architecture and state:** Separates state in `DataTableModel`, behavior in `DataTableController`, and style resolution in `DataTableStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.dragAndDrop`, `config.interaction.focusRing`, `config.interaction.gestures`, `config.interaction.resizing`, `config.layout.zIndex`, `config.motion.layoutTransitions` from the active `VolouxProvider` context.
- **Sizing:** Rows and columns outside of the view are left out in tables with more than 50 rows or 20 columns. The row in use stays rendered, so the keyboard reaches every cell. Shorter tables let rows grow with their content.
- **Accessibility and keyboard support:** Exposes `role="grid"` or `role="treegrid"` with rows, headers, and cells, and tells assistive technologies how many rows and columns there are when some are left out. The focused cell is scrolled into view beside pinned columns and below the header.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
