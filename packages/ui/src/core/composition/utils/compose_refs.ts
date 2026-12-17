import type { Ref, RefCallback } from "react";

/**
 * Merges multiple React refs (callback refs and mutable ref objects) into a single ref callback,
 * forwarding React 19 ref cleanup functions cleanly.
 */
export function composeRefs<T>(...refs: ReadonlyArray<Ref<T> | undefined>): RefCallback<T> {
  return (node: T | null): (() => void) | undefined => {
    const cleanups: Array<() => void> = [];
    for (const ref of refs) {
      if (ref === undefined || ref === null) {
        continue;
      }
      if (typeof ref === "function") {
        const result = ref(node);
        if (typeof result === "function") {
          cleanups.push(result);
        }
      } else {
        ref.current = node;
      }
    }
    if (cleanups.length === 0) {
      return undefined;
    }
    return (): void => {
      for (const cleanup of cleanups) {
        cleanup();
      }
    };
  };
}
