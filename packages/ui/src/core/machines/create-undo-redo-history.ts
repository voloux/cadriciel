import type { UndoRedoHistory } from "../types/undo-redo-history.js";

export function createUndoRedoHistory<T>(options: {
  readonly initial: T;
  readonly maxDepth?: number | undefined;
}): UndoRedoHistory<T> {
  const maxDepth = Math.max(1, Math.floor(options.maxDepth ?? 100));
  let past: T[] = [];
  let present: T = options.initial;
  let future: T[] = [];

  function push(next: T): T {
    past = [...past, present];
    if (past.length > maxDepth) {
      past = past.slice(past.length - maxDepth);
    }
    present = next;
    future = [];
    return present;
  }

  function undo(): T {
    if (past.length === 0) {
      return present;
    }
    const previous = past.at(-1);
    if (previous === undefined) {
      return present;
    }
    past = past.slice(0, -1);
    future = [present, ...future];
    present = previous;
    return present;
  }

  function redo(): T {
    if (future.length === 0) {
      return present;
    }
    const next = future[0];
    if (next === undefined) {
      return present;
    }
    future = future.slice(1);
    past = [...past, present];
    present = next;
    return present;
  }

  return {
    getPresent: () => present,
    canUndo: () => past.length > 0,
    canRedo: () => future.length > 0,
    push,
    undo,
    redo,
    clear: (nextPresent) => {
      past = [];
      future = [];
      if (nextPresent !== undefined) {
        present = nextPresent;
      }
    },
  };
}
