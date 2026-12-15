import type { DisclosureMachine } from "../types/disclosure-machine.js";

export function createDisclosureMachine(options?: {
  readonly mode?: "single" | "multiple" | "stack" | undefined;
  readonly collapsible?: boolean | undefined;
  readonly initialOpenIds?: readonly string[] | undefined;
  readonly recessionFactor?: number | undefined;
}): DisclosureMachine {
  const mode = options?.mode ?? "single";
  const collapsible = options?.collapsible ?? true;
  const recessionFactor = options?.recessionFactor ?? 0.96;

  let openStack: string[] = [];
  if (options?.initialOpenIds !== undefined) {
    if (mode === "single") {
      const first = options.initialOpenIds[0];
      if (first !== undefined) {
        openStack = [first];
      }
    } else {
      const seen = new Set<string>();
      for (const id of options.initialOpenIds) {
        if (!seen.has(id)) {
          seen.add(id);
          openStack.push(id);
        }
      }
    }
  }

  function isOpen(id: string): boolean {
    return openStack.includes(id);
  }

  function open(id: string): readonly string[] {
    if (mode === "single") {
      openStack = [id];
      return [...openStack];
    }
    if (openStack.includes(id)) {
      if (mode === "stack") {
        openStack = [...openStack.filter((entry) => entry !== id), id];
      }
      return [...openStack];
    }
    openStack = [...openStack, id];
    return [...openStack];
  }

  function close(id: string): readonly string[] {
    if (!openStack.includes(id)) {
      return [...openStack];
    }
    if (!collapsible && openStack.length <= 1) {
      return [...openStack];
    }
    openStack = openStack.filter((entry) => entry !== id);
    return [...openStack];
  }

  function toggle(id: string): readonly string[] {
    if (isOpen(id)) {
      return close(id);
    }
    return open(id);
  }

  function closeAll(): readonly string[] {
    if (!collapsible && openStack.length > 0) {
      const first = openStack[0];
      openStack = first !== undefined ? [first] : [];
      return [...openStack];
    }
    openStack = [];
    return [];
  }

  function getDepth(id: string): number {
    const index = openStack.indexOf(id);
    if (index === -1) {
      return -1;
    }
    return openStack.length - 1 - index;
  }

  function getRecessionScale(id: string): number {
    const depth = getDepth(id);
    if (depth <= 0) {
      return 1;
    }
    return recessionFactor ** depth;
  }

  return {
    getOpenIds: () => [...openStack],
    isOpen,
    open,
    close,
    toggle,
    closeAll,
    getDepth,
    getRecessionScale,
  };
}
