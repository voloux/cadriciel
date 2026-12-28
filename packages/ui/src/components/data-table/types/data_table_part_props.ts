import type { HapticEvent } from "@voloux/ui/motion";

import type { DataTableController } from "../controllers/data_table_controller.js";
import type { DataTableProps } from "./data_table_props.js";

/** What the headers, rows, and cells of a table share. */
export interface DataTablePartProps<
  T extends Readonly<Record<string, unknown>> = Readonly<Record<string, unknown>>,
> {
  readonly controller: DataTableController<T>;
  /** The props of the table itself. */
  readonly table: DataTableProps<T>;
  readonly onTactile: (event: HapticEvent) => void;
}
