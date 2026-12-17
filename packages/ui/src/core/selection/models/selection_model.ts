import { BaseModel } from "../../mvc/index.js";

import type { SelectionBehavior } from "../types/selection_behavior.js";
import type { SelectionCheckState } from "../types/selection_check_state.js";
import type { SelectionMode } from "../types/selection_mode.js";
import type { SelectionOptions } from "../types/selection_options.js";
import type { SelectionState } from "../types/selection_state.js";

export class SelectionModel extends BaseModel<SelectionState> {
  readonly #items: readonly string[];
  readonly #mode: SelectionMode;
  readonly #behavior: SelectionBehavior;
  readonly #minSelected: number;
  readonly #maxSelected: number;
  readonly #validItems: ReadonlySet<string>;
  readonly #disabledKeys: ReadonlySet<string>;
  readonly #childrenByParent: Readonly<Record<string, readonly string[]>>;
  readonly #selected = new Set<string>();
  #anchorKey: string | null = null;

  constructor(options: SelectionOptions) {
    const mode: SelectionMode = options.mode ?? "multiple";
    const behavior: SelectionBehavior = options.behavior ?? "toggle";
    const minSelected = Math.max(0, options.minSelected ?? 0);
    let defaultMaxSelected = options.items.length;
    if (mode === "none") {
      defaultMaxSelected = 0;
    } else if (mode === "single") {
      defaultMaxSelected = 1;
    }
    const maxSelected =
      options.maxSelected !== undefined
        ? Math.max(minSelected, options.maxSelected)
        : defaultMaxSelected;
    const validItems = new Set<string>(options.items);
    const disabledKeys = new Set<string>(options.disabledKeys ?? []);
    const initialSelected: string[] = [];

    if (mode !== "none" && options.initialSelected !== undefined) {
      const initialSet = new Set<string>();
      for (const id of options.initialSelected) {
        if (
          validItems.has(id) &&
          !disabledKeys.has(id) &&
          initialSet.size < maxSelected &&
          !initialSet.has(id)
        ) {
          initialSet.add(id);
          initialSelected.push(id);
        }
      }
    }

    const initialAnchor = initialSelected.at(-1) ?? null;

    super({ selectedIds: initialSelected, items: options.items, mode, anchorKey: initialAnchor });
    this.#items = options.items;
    this.#mode = mode;
    this.#behavior = behavior;
    this.#minSelected = minSelected;
    this.#maxSelected = maxSelected;
    this.#validItems = validItems;
    this.#disabledKeys = disabledKeys;
    this.#childrenByParent = options.childrenByParent ?? {};
    this.#anchorKey = initialAnchor;
    for (const id of initialSelected) {
      this.#selected.add(id);
    }
  }

  getSelectedIds(): readonly string[] {
    return [...this.#selected];
  }

  getAnchorKey(): string | null {
    return this.#anchorKey;
  }

  setAnchorKey(key: string | null): void {
    this.#anchorKey = key;
  }

  getCheckState(id: string): SelectionCheckState {
    const descendants = this.#getDescendants(id);
    if (descendants.length === 0) {
      return this.#selected.has(id) ? "checked" : "unchecked";
    }
    const leafDescendants = descendants.filter((desc) => {
      const nested = this.#childrenByParent[desc];
      return nested === undefined || nested.length === 0;
    });
    const targets = leafDescendants.length > 0 ? leafDescendants : descendants;
    let checkedCount = 0;
    for (const target of targets) {
      if (this.#selected.has(target)) {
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

  getSelectAllState(visibleKeys?: readonly string[]): SelectionCheckState {
    const leaves = this.#getSelectableKeys(visibleKeys);
    if (leaves.length === 0) {
      return "unchecked";
    }
    let checkedCount = 0;
    for (const id of leaves) {
      if (this.#selected.has(id)) {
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

  select(id: string): readonly string[] {
    if (this.#mode === "none" || !this.#validItems.has(id) || this.#disabledKeys.has(id)) {
      return [...this.#selected];
    }
    this.#anchorKey = id;
    const descendants = this.#getDescendants(id);
    if (descendants.length > 0 && this.#mode === "multiple") {
      for (const desc of descendants) {
        if (
          this.#validItems.has(desc) &&
          !this.#disabledKeys.has(desc) &&
          this.#selected.size < this.#maxSelected
        ) {
          this.#selected.add(desc);
        }
      }
      return this.#commitSelected();
    }

    if (this.#mode === "single") {
      this.#selected.clear();
      this.#selected.add(id);
      return this.#commitSelected();
    }

    if (!this.#selected.has(id) && this.#selected.size < this.#maxSelected) {
      this.#selected.add(id);
    }
    return this.#commitSelected();
  }

  deselect(id: string): readonly string[] {
    if (this.#disabledKeys.has(id)) {
      return [...this.#selected];
    }
    const descendants = this.#getDescendants(id);
    if (descendants.length > 0 && this.#mode === "multiple") {
      for (const desc of descendants) {
        if (
          !this.#disabledKeys.has(desc) &&
          this.#selected.has(desc) &&
          this.#selected.size > this.#minSelected
        ) {
          this.#selected.delete(desc);
        }
      }
      return this.#commitSelected();
    }

    if (this.#selected.has(id) && this.#selected.size > this.#minSelected) {
      this.#selected.delete(id);
    }
    return this.#commitSelected();
  }

  toggle(id: string): readonly string[] {
    if (this.#mode === "none" || this.#disabledKeys.has(id)) {
      return [...this.#selected];
    }
    if (this.#behavior === "replace" && this.#mode === "multiple") {
      this.#selected.clear();
      if (this.#validItems.has(id)) {
        this.#selected.add(id);
        this.#anchorKey = id;
      }
      return this.#commitSelected();
    }
    const checkState = this.getCheckState(id);
    if (checkState === "checked") {
      return this.deselect(id);
    }
    return this.select(id);
  }

  selectRange(toKey: string, visibleKeys?: readonly string[]): readonly string[] {
    if (this.#mode === "none" || this.#disabledKeys.has(toKey) || !this.#validItems.has(toKey)) {
      return [...this.#selected];
    }
    if (this.#mode === "single") {
      return this.select(toKey);
    }
    const ordered = visibleKeys ?? this.#items;
    const anchor = this.#anchorKey ?? toKey;
    const startIdx = ordered.indexOf(anchor);
    const endIdx = ordered.indexOf(toKey);
    if (startIdx === -1 || endIdx === -1) {
      return this.select(toKey);
    }
    const lo = Math.min(startIdx, endIdx);
    const hi = Math.max(startIdx, endIdx);
    for (let i = lo; i <= hi; i += 1) {
      const key = ordered[i];
      if (
        key !== undefined &&
        this.#validItems.has(key) &&
        !this.#disabledKeys.has(key) &&
        this.#selected.size < this.#maxSelected
      ) {
        this.#selected.add(key);
      }
    }
    return this.#commitSelected();
  }

  setSelectedKeys(keys: readonly string[]): readonly string[] {
    if (this.#mode === "none") {
      return [...this.#selected];
    }
    this.#selected.clear();
    for (const id of keys) {
      if (
        this.#validItems.has(id) &&
        !this.#disabledKeys.has(id) &&
        this.#selected.size < this.#maxSelected
      ) {
        this.#selected.add(id);
      }
    }
    this.#anchorKey = keys.at(-1) ?? null;
    return this.#commitSelected();
  }

  selectAll(visibleKeys?: readonly string[]): readonly string[] {
    if (this.#mode !== "multiple") {
      return [...this.#selected];
    }
    const leaves = this.#getSelectableKeys(visibleKeys);
    for (const id of leaves) {
      if (this.#selected.size >= this.#maxSelected) {
        break;
      }
      this.#selected.add(id);
    }
    return this.#commitSelected();
  }

  clearAll(): readonly string[] {
    const current = [...this.#selected];
    for (const id of current) {
      if (this.#selected.size <= this.#minSelected) {
        break;
      }
      this.#selected.delete(id);
    }
    this.#anchorKey = null;
    return this.#commitSelected();
  }

  #getDescendants(id: string): readonly string[] {
    const direct = this.#childrenByParent[id];
    if (direct === undefined || direct.length === 0) {
      return [];
    }
    const result: string[] = [];
    for (const child of direct) {
      result.push(child);
      for (const nested of this.#getDescendants(child)) {
        result.push(nested);
      }
    }
    return result;
  }

  #getSelectableKeys(visibleKeys?: readonly string[]): readonly string[] {
    const source = visibleKeys ?? this.#items;
    const leaves: string[] = [];
    for (const id of source) {
      if (!this.#validItems.has(id) || this.#disabledKeys.has(id)) {
        continue;
      }
      const children = this.#childrenByParent[id];
      if (children === undefined || children.length === 0) {
        leaves.push(id);
      }
    }
    return leaves;
  }

  #commitSelected(): readonly string[] {
    const nextSelected = [...this.#selected];
    this.setState({
      selectedIds: nextSelected,
      items: this.#items,
      mode: this.#mode,
      anchorKey: this.#anchorKey,
    });
    return [...nextSelected];
  }
}
