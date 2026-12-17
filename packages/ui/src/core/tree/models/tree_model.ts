import { BaseModel } from "../../mvc/index.js";

import type { TreeNavigationKey } from "../types/tree_navigation_key.js";
import type { TreeNodeInput } from "../types/tree_node_input.js";
import type { TreeOptions } from "../types/tree_options.js";
import type { TreeState } from "../types/tree_state.js";
import type { TreeVisibleNode } from "../types/tree_visible_node.js";

export class TreeModel extends BaseModel<TreeState> {
  readonly #nodes: readonly TreeNodeInput[];
  readonly #expandedIds: Set<string>;
  readonly #parentById = new Map<string, string | null>();
  readonly #childrenCountById = new Map<string, number>();
  #activeId: string | null;

  constructor(options: TreeOptions) {
    const expandedIds = new Set<string>(options.initialExpandedIds ?? []);
    const activeId = options.initialActiveId ?? options.nodes[0]?.id ?? null;
    const visibleNodes = TreeModel.#collectVisibleNodes(options.nodes, expandedIds);

    super({ activeId, expandedIds: [...expandedIds], visibleNodes });
    this.#nodes = options.nodes;
    this.#expandedIds = expandedIds;
    this.#activeId = activeId;
    this.#indexTree(options.nodes, null);
  }

  static #collectVisibleNodes(
    nodes: readonly TreeNodeInput[],
    expandedIds: ReadonlySet<string>,
  ): readonly TreeVisibleNode[] {
    const result: TreeVisibleNode[] = [];
    const walk = (branch: readonly TreeNodeInput[], depth: number): void => {
      for (const node of branch) {
        const childList = node.children ?? [];
        const hasChildren = childList.length > 0;
        const expanded = hasChildren && expandedIds.has(node.id);
        result.push({ id: node.id, depth, hasChildren, expanded });
        if (expanded) {
          walk(childList, depth + 1);
        }
      }
    };
    walk(nodes, 0);
    return result;
  }

  getVisibleNodes(): readonly TreeVisibleNode[] {
    return TreeModel.#collectVisibleNodes(this.#nodes, this.#expandedIds);
  }

  getActiveId(): string | null {
    return this.#activeId;
  }

  expand(id: string): void {
    if ((this.#childrenCountById.get(id) ?? 0) > 0) {
      this.#expandedIds.add(id);
      this.#commit();
    }
  }

  collapse(id: string): void {
    this.#expandedIds.delete(id);
    let ancestorId =
      this.#activeId === null ? null : (this.#parentById.get(this.#activeId) ?? null);
    while (ancestorId !== null) {
      if (ancestorId === id) {
        this.#activeId = id;
        this.#commit();
        return;
      }
      ancestorId = this.#parentById.get(ancestorId) ?? null;
    }
    this.#commit();
  }

  toggle(id: string): void {
    if (this.#expandedIds.has(id)) {
      this.collapse(id);
    } else {
      this.expand(id);
    }
  }

  moveFocus(key: TreeNavigationKey): string | null {
    const visible = this.getVisibleNodes();
    if (visible.length === 0) {
      this.#activeId = null;
      this.#commit();
      return null;
    }

    const currentIndex = visible.findIndex((node) => node.id === this.#activeId);
    const index = currentIndex === -1 ? 0 : currentIndex;
    const current = visible[index];

    switch (key) {
      case "Home": {
        this.#activeId = visible[0]?.id ?? null;
        this.#commit();
        return this.#activeId;
      }
      case "End": {
        this.#activeId = visible.at(-1)?.id ?? null;
        this.#commit();
        return this.#activeId;
      }
      case "ArrowDown": {
        const next = visible[Math.min(visible.length - 1, index + 1)];
        this.#activeId = next?.id ?? this.#activeId;
        this.#commit();
        return this.#activeId;
      }
      case "ArrowUp": {
        const prev = visible[Math.max(0, index - 1)];
        this.#activeId = prev?.id ?? this.#activeId;
        this.#commit();
        return this.#activeId;
      }
      case "ArrowRight": {
        if (current === undefined) {
          return this.#activeId;
        }
        if (current.hasChildren && !current.expanded) {
          this.expand(current.id);
          return this.#activeId;
        }
        if (current.hasChildren && current.expanded) {
          const next = visible[index + 1];
          if (next !== undefined) {
            this.#activeId = next.id;
            this.#commit();
          }
        }
        return this.#activeId;
      }
      case "ArrowLeft": {
        if (current === undefined) {
          return this.#activeId;
        }
        if (current.hasChildren && current.expanded) {
          this.collapse(current.id);
          return this.#activeId;
        }
        const parentId = this.#parentById.get(current.id) ?? null;
        if (parentId !== null) {
          this.#activeId = parentId;
          this.#commit();
        }
        return this.#activeId;
      }
    }
  }

  #indexTree(nodes: readonly TreeNodeInput[], parentId: string | null): void {
    for (const node of nodes) {
      this.#parentById.set(node.id, parentId);
      const childList = node.children ?? [];
      this.#childrenCountById.set(node.id, childList.length);
      if (childList.length > 0) {
        this.#indexTree(childList, node.id);
      }
    }
  }

  #commit(): void {
    this.setState({
      activeId: this.#activeId,
      expandedIds: [...this.#expandedIds],
      visibleNodes: this.getVisibleNodes(),
    });
  }
}
