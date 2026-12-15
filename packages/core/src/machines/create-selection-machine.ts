import type { SelectionMachine } from "../types/selection-machine.js";

export function createSelectionMachine(options: {
  readonly items: readonly string[];
  readonly mode?: "single" | "multiple" | undefined;
  readonly initialSelected?: readonly string[] | undefined;
  readonly minSelected?: number | undefined;
  readonly maxSelected?: number | undefined;
  readonly childrenByParent?: Readonly<Record<string, readonly string[]>> | undefined;
}): SelectionMachine {
  const mode = options.mode ?? "multiple";
  const minSelected = Math.max(0, options.minSelected ?? 0);
  const defaultMaxSelected = mode === "single" ? 1 : options.items.length;
  const maxSelected =
    options.maxSelected !== undefined
      ? Math.max(minSelected, options.maxSelected)
      : defaultMaxSelected;

  const validItems = new Set<string>(options.items);
  const childrenByParent = options.childrenByParent ?? {};
  const selected = new Set<string>();

  if (options.initialSelected !== undefined) {
    for (const id of options.initialSelected) {
      if (validItems.has(id) && selected.size < maxSelected) {
        selected.add(id);
      }
    }
  }

  function getDescendants(id: string): readonly string[] {
    const direct = childrenByParent[id];
    if (direct === undefined || direct.length === 0) {
      return [];
    }
    const result: string[] = [];
    for (const child of direct) {
      result.push(child);
      for (const nested of getDescendants(child)) {
        result.push(nested);
      }
    }
    return result;
  }

  function getLeafItems(): readonly string[] {
    const leaves: string[] = [];
    for (const id of options.items) {
      const children = childrenByParent[id];
      if (children === undefined || children.length === 0) {
        leaves.push(id);
      }
    }
    return leaves;
  }

  function getCheckState(id: string): "checked" | "unchecked" | "indeterminate" {
    const descendants = getDescendants(id);
    if (descendants.length === 0) {
      return selected.has(id) ? "checked" : "unchecked";
    }
    const leafDescendants = descendants.filter((desc) => {
      const nested = childrenByParent[desc];
      return nested === undefined || nested.length === 0;
    });
    const targets = leafDescendants.length > 0 ? leafDescendants : descendants;
    let checkedCount = 0;
    for (const target of targets) {
      if (selected.has(target)) {
        checkedCount += 1;
      }
    }
    if (checkedCount === 0) {
      return "unchecked";
    }
    if (checkedCount === targets.length) {
      return "checked";
    }
    return "indeterminate";
  }

  function select(id: string): readonly string[] {
    if (!validItems.has(id)) {
      return [...selected];
    }
    const descendants = getDescendants(id);
    if (descendants.length > 0 && mode === "multiple") {
      for (const desc of descendants) {
        if (validItems.has(desc) && selected.size < maxSelected) {
          selected.add(desc);
        }
      }
      return [...selected];
    }

    if (mode === "single") {
      selected.clear();
      selected.add(id);
      return [...selected];
    }

    if (!selected.has(id) && selected.size < maxSelected) {
      selected.add(id);
    }
    return [...selected];
  }

  function deselect(id: string): readonly string[] {
    const descendants = getDescendants(id);
    if (descendants.length > 0 && mode === "multiple") {
      for (const desc of descendants) {
        if (selected.has(desc) && selected.size > minSelected) {
          selected.delete(desc);
        }
      }
      return [...selected];
    }

    if (selected.has(id) && selected.size > minSelected) {
      selected.delete(id);
    }
    return [...selected];
  }

  function toggle(id: string): readonly string[] {
    const state = getCheckState(id);
    if (state === "checked") {
      return deselect(id);
    }
    return select(id);
  }

  function selectAll(): readonly string[] {
    const leaves = getLeafItems();
    for (const id of leaves) {
      if (selected.size >= maxSelected) {
        break;
      }
      selected.add(id);
    }
    return [...selected];
  }

  function clearAll(): readonly string[] {
    const current = [...selected];
    for (const id of current) {
      if (selected.size <= minSelected) {
        break;
      }
      selected.delete(id);
    }
    return [...selected];
  }

  function getSelectAllState(): "checked" | "unchecked" | "indeterminate" {
    const leaves = getLeafItems();
    if (leaves.length === 0) {
      return "unchecked";
    }
    let checkedCount = 0;
    for (const id of leaves) {
      if (selected.has(id)) {
        checkedCount += 1;
      }
    }
    if (checkedCount === 0) {
      return "unchecked";
    }
    if (checkedCount === leaves.length) {
      return "checked";
    }
    return "indeterminate";
  }

  return {
    getSelectedIds: () => [...selected],
    getCheckState,
    getSelectAllState,
    select,
    deselect,
    toggle,
    selectAll,
    clearAll,
  };
}
