import type { NativeGridCell } from "./native_grid_cell.js";

export interface NativeGridRow {
  readonly key: string;
  readonly cells: readonly NativeGridCell[];
}
