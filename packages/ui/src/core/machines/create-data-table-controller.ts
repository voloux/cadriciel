import type { DataTableController } from "../types/data-table-controller.js";

const FORMULA_TRIGGER_PATTERN = /^[=+\-@\t\r]/;
const PLAIN_NUMBER_PATTERN = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;

function stringifyCsvValue(value: unknown): string {
  if (typeof value === "string") {
    // Spreadsheet applications execute text cells that begin with "=", "+", "-", "@", tab, or
    // carriage return as formulas. User-supplied text is neutralised with a leading apostrophe
    // (the OWASP CSV-injection mitigation); signed numeric text such as "-12.5" is left intact.
    return FORMULA_TRIGGER_PATTERN.test(value) && !PLAIN_NUMBER_PATTERN.test(value)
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

function escapeCsvCell(value: unknown): string {
  const raw = stringifyCsvValue(value);
  if (raw.includes(",") || raw.includes('"') || raw.includes("\n") || raw.includes("\r")) {
    return `"${raw.replaceAll('"', '""')}"`;
  }
  return raw;
}

function compareValues(a: unknown, b: unknown): number {
  if (typeof a === "number" && typeof b === "number") {
    return a - b;
  }
  const strA =
    typeof a === "string" || typeof a === "number" || typeof a === "boolean" ? String(a) : "";
  const strB =
    typeof b === "string" || typeof b === "number" || typeof b === "boolean" ? String(b) : "";
  return strA.localeCompare(strB);
}

export function createDataTableController<T extends Readonly<Record<string, unknown>>>(options: {
  readonly rows: readonly T[];
  readonly columns: ReadonlyArray<{
    readonly id: string;
    readonly header: string;
    readonly widthPx?: number | undefined;
    readonly minWidthPx?: number | undefined;
  }>;
  readonly getRowId: (row: T) => string;
}): DataTableController<T> {
  let sortDescriptors: Array<{ readonly columnId: string; readonly direction: "asc" | "desc" }> =
    [];
  let filterQuery = "";
  const selectedIds = new Set<string>();
  const widths = new Map<string, number>();
  const minWidths = new Map<string, number>();

  for (const col of options.columns) {
    widths.set(col.id, col.widthPx ?? 160);
    minWidths.set(col.id, col.minWidthPx ?? 64);
  }

  function getRows(): readonly T[] {
    const query = filterQuery.trim().toLowerCase();
    let filtered = [...options.rows];

    if (query.length > 0) {
      filtered = filtered.filter((row) => {
        for (const col of options.columns) {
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

    if (sortDescriptors.length === 0) {
      return filtered;
    }

    return filtered.toSorted((rowA, rowB) => {
      for (const descriptor of sortDescriptors) {
        const cmp = compareValues(rowA[descriptor.columnId], rowB[descriptor.columnId]);
        if (cmp !== 0) {
          return descriptor.direction === "asc" ? cmp : -cmp;
        }
      }
      return 0;
    });
  }

  function toggleSort(columnId: string, multi?: boolean): void {
    const existingIndex = sortDescriptors.findIndex((d) => d.columnId === columnId);
    if (multi === true) {
      if (existingIndex === -1) {
        sortDescriptors = [...sortDescriptors, { columnId, direction: "asc" }];
        return;
      }
      const existing = sortDescriptors[existingIndex];
      if (existing?.direction === "asc") {
        sortDescriptors = sortDescriptors.map((d, idx) =>
          idx === existingIndex ? { columnId, direction: "desc" } : d,
        );
        return;
      }
      sortDescriptors = sortDescriptors.filter((d) => d.columnId !== columnId);
      return;
    }

    if (existingIndex === -1) {
      sortDescriptors = [{ columnId, direction: "asc" }];
      return;
    }
    const existing = sortDescriptors[existingIndex];
    if (existing?.direction === "asc") {
      sortDescriptors = [{ columnId, direction: "desc" }];
      return;
    }
    sortDescriptors = [];
  }

  function setColumnWidth(columnId: string, widthPx: number): void {
    const min = minWidths.get(columnId) ?? 64;
    widths.set(columnId, Math.max(min, widthPx));
  }

  function toggleRowSelection(rowId: string): readonly string[] {
    if (selectedIds.has(rowId)) {
      selectedIds.delete(rowId);
    } else {
      selectedIds.add(rowId);
    }
    return [...selectedIds];
  }

  function exportCsv(): string {
    const headerRow = options.columns.map((col) => escapeCsvCell(col.header)).join(",");
    const dataRows = getRows().map((row) =>
      options.columns.map((col) => escapeCsvCell(row[col.id])).join(","),
    );
    return [headerRow, ...dataRows].join("\n");
  }

  return {
    getRows,
    getSortDescriptors: () => [...sortDescriptors],
    toggleSort,
    setFilterQuery: (query) => {
      filterQuery = query;
    },
    getColumnWidth: (columnId) => widths.get(columnId) ?? 160,
    setColumnWidth,
    toggleRowSelection,
    getSelectedRowIds: () => [...selectedIds],
    exportCsv,
  };
}
