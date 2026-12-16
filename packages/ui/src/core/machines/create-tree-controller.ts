import type { TreeController } from "../types/tree-controller.js";
import type { TreeNodeInput } from "../types/tree-node-input.js";

export function createTreeController(options: {
  readonly nodes: readonly TreeNodeInput[];
  readonly initialExpandedIds?: readonly string[] | undefined;
  readonly initialActiveId?: string | undefined;
}): TreeController {
  const expandedIds = new Set<string>(options.initialExpandedIds ?? []);
  const parentById = new Map<string, string | null>();
  const childrenCountById = new Map<string, number>();

  function indexTree(nodes: readonly TreeNodeInput[], parentId: string | null): void {
    for (const node of nodes) {
      parentById.set(node.id, parentId);
      const childList = node.children ?? [];
      childrenCountById.set(node.id, childList.length);
      if (childList.length > 0) {
        indexTree(childList, node.id);
      }
    }
  }

  indexTree(options.nodes, null);

  function getVisibleNodes(): ReadonlyArray<{
    readonly id: string;
    readonly depth: number;
    readonly hasChildren: boolean;
    readonly expanded: boolean;
  }> {
    const result: Array<{
      readonly id: string;
      readonly depth: number;
      readonly hasChildren: boolean;
      readonly expanded: boolean;
    }> = [];

    function walk(nodes: readonly TreeNodeInput[], depth: number): void {
      for (const node of nodes) {
        const childList = node.children ?? [];
        const hasChildren = childList.length > 0;
        const expanded = hasChildren && expandedIds.has(node.id);
        result.push({ id: node.id, depth, hasChildren, expanded });
        if (expanded) {
          walk(childList, depth + 1);
        }
      }
    }

    walk(options.nodes, 0);
    return result;
  }

  let activeId: string | null = options.initialActiveId ?? options.nodes[0]?.id ?? null;

  function expand(id: string): void {
    if ((childrenCountById.get(id) ?? 0) > 0) {
      expandedIds.add(id);
    }
  }

  function collapse(id: string): void {
    expandedIds.delete(id);
    // A collapsed branch hides its descendants: keep the active node on something visible.
    let ancestorId = activeId === null ? null : (parentById.get(activeId) ?? null);
    while (ancestorId !== null) {
      if (ancestorId === id) {
        activeId = id;
        return;
      }
      ancestorId = parentById.get(ancestorId) ?? null;
    }
  }

  function toggle(id: string): void {
    if (expandedIds.has(id)) {
      collapse(id);
    } else {
      expand(id);
    }
  }

  function moveFocus(
    key: "ArrowDown" | "ArrowUp" | "ArrowRight" | "ArrowLeft" | "Home" | "End",
  ): string | null {
    const visible = getVisibleNodes();
    if (visible.length === 0) {
      activeId = null;
      return null;
    }

    const currentIndex = visible.findIndex((node) => node.id === activeId);
    const index = currentIndex === -1 ? 0 : currentIndex;
    const current = visible[index];

    switch (key) {
      case "Home": {
        activeId = visible[0]?.id ?? null;
        return activeId;
      }
      case "End": {
        activeId = visible.at(-1)?.id ?? null;
        return activeId;
      }
      case "ArrowDown": {
        const next = visible[Math.min(visible.length - 1, index + 1)];
        activeId = next?.id ?? activeId;
        return activeId;
      }
      case "ArrowUp": {
        const prev = visible[Math.max(0, index - 1)];
        activeId = prev?.id ?? activeId;
        return activeId;
      }
      case "ArrowRight": {
        if (current === undefined) {
          return activeId;
        }
        if (current.hasChildren && !current.expanded) {
          expand(current.id);
          return activeId;
        }
        if (current.hasChildren && current.expanded) {
          const next = visible[index + 1];
          if (next !== undefined) {
            activeId = next.id;
          }
        }
        return activeId;
      }
      case "ArrowLeft": {
        if (current === undefined) {
          return activeId;
        }
        if (current.hasChildren && current.expanded) {
          collapse(current.id);
          return activeId;
        }
        const parentId = parentById.get(current.id) ?? null;
        if (parentId !== null) {
          activeId = parentId;
        }
        return activeId;
      }
    }
  }

  return { getVisibleNodes, getActiveId: () => activeId, expand, collapse, toggle, moveFocus };
}
