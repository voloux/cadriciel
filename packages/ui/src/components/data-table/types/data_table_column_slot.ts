import type { DataTableColumn } from "./data_table_column.js";

/** A rendered column, or the room of columns that are out of view. */
export type DataTableColumnSlot<
  T extends Readonly<Record<string, unknown>> = Readonly<Record<string, unknown>>,
> =
  | {
      readonly kind: "column";
      readonly key: string;
      readonly column: DataTableColumn<T>;
      readonly index: number;
      readonly width: number;
      /** The place among all columns, in tables that do not render all of them. */
      readonly ariaColIndex: number | undefined;
    }
  | { readonly kind: "space"; readonly key: string; readonly width: number };
