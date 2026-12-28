import { BaseModel } from "../../mvc/index.js";

import type { DataTableColumn } from "../types/data_table_column.js";
import type { DataTableOptions } from "../types/data_table_options.js";
import type { DataTableSortDescriptor } from "../types/data_table_sort_descriptor.js";
import type { DataTableState } from "../types/data_table_state.js";

export class DataTableModel<T extends Readonly<Record<string, unknown>>> extends BaseModel<
  DataTableState<T>
> {
  static readonly FORMULA_TRIGGER_PATTERN = /^[=+\-@\t\r]/;
  static readonly PLAIN_NUMBER_PATTERN = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;

  readonly #sourceRows: readonly T[];
  readonly #columns: readonly DataTableColumn[];
  readonly #getRowId: (row: T) => string;
  #selectedIds = new Set<string>();
  readonly #widths = new Map<string, number>();
  readonly #minWidths = new Map<string, number>();
  #sortDescriptors: DataTableSortDescriptor[] = [];
  #filterQuery = "";

  constructor(options: DataTableOptions<T>) {
    const initialWidths: Record<string, number> = {};
    for (const col of options.columns) {
      initialWidths[col.id] = col.widthPx ?? 160;
    }

    super({
      rows: [...options.rows],
      sortDescriptors: [],
      filterQuery: "",
      selectedRowIds: [],
      columnWidths: initialWidths,
    });

    this.#sourceRows = options.rows;
    this.#columns = options.columns;
    this.#getRowId = options.getRowId;

    for (const col of options.columns) {
      this.#widths.set(col.id, col.widthPx ?? 160);
      this.#minWidths.set(col.id, col.minWidthPx ?? 64);
    }
  }

  static #stringifyCsvValue(value: unknown): string {
    if (typeof value === "string") {
      return DataTableModel.FORMULA_TRIGGER_PATTERN.test(value) &&
        !DataTableModel.PLAIN_NUMBER_PATTERN.test(value)
        ? `'${value}`
        : value;
    }
    if (typeof value === "number" || typeof value === "boolean" || typeof value === "bigint") {
      return String(value);
    }
    if (value instanceof Date) {
      return Number.isNaN(value.getTime()) ? "" : value.toISOString();
    }
    return "";
  }

  static #escapeCsvCell(value: unknown): string {
    const raw = DataTableModel.#stringifyCsvValue(value);
    if (raw.includes(",") || raw.includes('"') || raw.includes("\n") || raw.includes("\r")) {
      return `"${raw.replaceAll('"', '""')}"`;
    }
    return raw;
  }

  static #compareValues(a: unknown, b: unknown): number {
    if (typeof a === "number" && typeof b === "number") {
      return a - b;
    }
    const strA =
      typeof a === "string" || typeof a === "number" || typeof a === "boolean" ? String(a) : "";
    const strB =
      typeof b === "string" || typeof b === "number" || typeof b === "boolean" ? String(b) : "";
    return strA.localeCompare(strB);
  }

  getRowId(row: T): string {
    return this.#getRowId(row);
  }

  getRows(): readonly T[] {
    const query = this.#filterQuery.trim().toLowerCase();
    let filtered = [...this.#sourceRows];

    if (query.length > 0) {
      filtered = filtered.filter((row) => {
        for (const col of this.#columns) {
          const val = row[col.id];
          if (typeof val === "string" && val.toLowerCase().includes(query)) {
            return true;
          }
          if (typeof val === "number" && String(val).includes(query)) {
            return true;
          }
        }
        return false;
      });
    }

    return this.sortRows(filtered);
  }

  /** Puts rows in the order of the sorted columns, for example the nested rows of a tree table. */
  sortRows(rows: readonly T[]): readonly T[] {
    if (this.#sortDescriptors.length === 0) {
      return rows;
    }
    const sorted = [...rows];
    sorted.sort((rowA, rowB) => {
      for (const descriptor of this.#sortDescriptors) {
        const cmp = DataTableModel.#compareValues(
          rowA[descriptor.columnId],
          rowB[descriptor.columnId],
        );
        if (cmp !== 0) {
          return descriptor.direction === "asc" ? cmp : -cmp;
        }
      }
      return 0;
    });
    return sorted;
  }

  getSortDescriptors(): readonly DataTableSortDescriptor[] {
    return [...this.#sortDescriptors];
  }

  toggleSort(columnId: string, multi?: boolean): void {
    const existingIndex = this.#sortDescriptors.findIndex((d) => d.columnId === columnId);
    if (multi === true) {
      if (existingIndex === -1) {
        this.#sortDescriptors = [...this.#sortDescriptors, { columnId, direction: "asc" }];
        this.#commit();
        return;
      }
      const existing = this.#sortDescriptors[existingIndex];
      if (existing?.direction === "asc") {
        this.#sortDescriptors = this.#sortDescriptors.map((d, idx) =>
          idx === existingIndex ? { columnId, direction: "desc" } : d,
        );
        this.#commit();
        return;
      }
      this.#sortDescriptors = this.#sortDescriptors.filter((d) => d.columnId !== columnId);
      this.#commit();
      return;
    }

    if (existingIndex === -1) {
      this.#sortDescriptors = [{ columnId, direction: "asc" }];
      this.#commit();
      return;
    }
    const existing = this.#sortDescriptors[existingIndex];
    if (existing?.direction === "asc") {
      this.#sortDescriptors = [{ columnId, direction: "desc" }];
      this.#commit();
      return;
    }
    this.#sortDescriptors = [];
    this.#commit();
  }

  setFilterQuery(query: string): void {
    this.#filterQuery = query;
    this.#commit();
  }

  getColumnWidth(columnId: string): number {
    return this.#widths.get(columnId) ?? 160;
  }

  setColumnWidth(columnId: string, widthPx: number): void {
    const min = this.#minWidths.get(columnId) ?? 64;
    this.#widths.set(columnId, Math.max(min, widthPx));
    this.#commit();
  }

  toggleRowSelection(rowId: string): readonly string[] {
    if (this.#selectedIds.has(rowId)) {
      this.#selectedIds.delete(rowId);
    } else {
      this.#selectedIds.add(rowId);
    }
    const selectedRowIds = [...this.#selectedIds];
    this.#commitSelection(selectedRowIds);
    return selectedRowIds;
  }

  setSelectedRowIds(ids: readonly string[]): readonly string[] {
    this.#selectedIds = new Set(ids);
    const selectedRowIds = [...this.#selectedIds];
    this.#commitSelection(selectedRowIds);
    return selectedRowIds;
  }

  getSelectedRowIds(): readonly string[] {
    return [...this.#selectedIds];
  }

  #commitSelection(selectedRowIds: readonly string[]): void {
    const prev = this.getState();
    this.setState({
      rows: prev.rows,
      sortDescriptors: prev.sortDescriptors,
      filterQuery: prev.filterQuery,
      selectedRowIds,
      columnWidths: prev.columnWidths,
    });
  }

  exportCsv(rows: readonly T[] = this.getRows()): string {
    const headerRow = this.#columns
      .map((col) => DataTableModel.#escapeCsvCell(col.header))
      .join(",");
    const dataRows = rows.map((row) =>
      this.#columns.map((col) => DataTableModel.#escapeCsvCell(row[col.id])).join(","),
    );
    return [headerRow, ...dataRows].join("\n");
  }

  #commit(): void {
    const widthsRecord: Record<string, number> = {};
    for (const [colId, width] of this.#widths) {
      widthsRecord[colId] = width;
    }
    this.setState({
      rows: this.getRows(),
      sortDescriptors: [...this.#sortDescriptors],
      filterQuery: this.#filterQuery,
      selectedRowIds: [...this.#selectedIds],
      columnWidths: widthsRecord,
    });
  }
}
