export interface SelectionMachine {
  readonly getSelectedIds: () => readonly string[];
  readonly getCheckState: (id: string) => "checked" | "unchecked" | "indeterminate";
  readonly getSelectAllState: () => "checked" | "unchecked" | "indeterminate";
  readonly select: (id: string) => readonly string[];
  readonly deselect: (id: string) => readonly string[];
  readonly toggle: (id: string) => readonly string[];
  readonly selectAll: () => readonly string[];
  readonly clearAll: () => readonly string[];
}
