import type { HapticEvent } from "@voloux/ui/motion";

import type { DataTableProps } from "./data_table_props.js";

/** What the keys of a cell need to know about its table. */
export interface DataTableCellKeyOptions<
  T extends Readonly<Record<string, unknown>> = Readonly<Record<string, unknown>>,
> {
  readonly isRtl: boolean;
  readonly isEditable: boolean;
  readonly table: DataTableProps<T>;
  readonly onCopy: (text: string) => void;
  readonly onTactile?: ((event: HapticEvent) => void) | undefined;
}
