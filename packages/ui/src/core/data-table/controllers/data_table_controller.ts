import { BaseController } from "../../mvc/index.js";
import { DataTableModel } from "../models/data_table_model.js";

import type { DataTableOptions } from "../types/data_table_options.js";
import type { DataTableSortDescriptor } from "../types/data_table_sort_descriptor.js";
import type { DataTableState } from "../types/data_table_state.js";

export class DataTableController<
  T extends Readonly<Record<string, unknown>>,
> extends BaseController<DataTableState<T>, DataTableModel<T>> {
  constructor(modelOrOptions: DataTableModel<T> | DataTableOptions<T>) {
    super("rows" in modelOrOptions ? new DataTableModel(modelOrOptions) : modelOrOptions);
  }

  getRows(): readonly T[] {
    return this.model.getRows();
  }

  getSortDescriptors(): readonly DataTableSortDescriptor[] {
    return this.model.getSortDescriptors();
  }

  toggleSort(columnId: string, multi?: boolean): void {
    this.model.toggleSort(columnId, multi);
  }

  setFilterQuery(query: string): void {
    this.model.setFilterQuery(query);
  }

  getColumnWidth(columnId: string): number {
    return this.model.getColumnWidth(columnId);
  }

  setColumnWidth(columnId: string, widthPx: number): void {
    this.model.setColumnWidth(columnId, widthPx);
  }

  toggleRowSelection(rowId: string): readonly string[] {
    return this.model.toggleRowSelection(rowId);
  }

  setSelectedRowIds(ids: readonly string[]): readonly string[] {
    return this.model.setSelectedRowIds(ids);
  }

  getSelectedRowIds(): readonly string[] {
    return this.model.getSelectedRowIds();
  }

  exportCsv(): string {
    return this.model.exportCsv();
  }
}
