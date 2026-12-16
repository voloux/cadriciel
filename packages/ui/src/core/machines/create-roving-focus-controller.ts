import type { RovingFocusController } from "../types/roving-focus-controller.js";

export function createRovingFocusController(options: {
  readonly count: number;
  readonly orientation?: "horizontal" | "vertical" | "grid" | undefined;
  readonly columns?: number | undefined;
  readonly wrap?: boolean | undefined;
  readonly pageSize?: number | undefined;
  readonly initialIndex?: number | undefined;
  readonly disabledIndices?: readonly number[] | undefined;
}): RovingFocusController {
  let count = Math.max(0, options.count);
  const orientation = options.orientation ?? "horizontal";
  const columns = Math.max(1, options.columns ?? 1);
  const wrap = options.wrap ?? true;
  const pageSize = Math.max(1, options.pageSize ?? 5);
  let disabled = new Set<number>(options.disabledIndices ?? []);

  function isEnabled(index: number): boolean {
    return index >= 0 && index < count && !disabled.has(index);
  }

  function findFirstEnabled(): number {
    for (let i = 0; i < count; i += 1) {
      if (isEnabled(i)) {
        return i;
      }
    }
    return -1;
  }

  function findLastEnabled(): number {
    for (let i = count - 1; i >= 0; i -= 1) {
      if (isEnabled(i)) {
        return i;
      }
    }
    return -1;
  }

  function stepBy(start: number, delta: number): number {
    if (count === 0) {
      return -1;
    }
    let current = start;
    for (let attempts = 0; attempts < count; attempts += 1) {
      let next = current + delta;
      if (next < 0 || next >= count) {
        if (!wrap) {
          return isEnabled(start) ? start : findFirstEnabled();
        }
        next = ((next % count) + count) % count;
      }
      if (isEnabled(next)) {
        return next;
      }
      current = next;
    }
    return isEnabled(start) ? start : -1;
  }

  function scanEnabled(from: number, to: number): number {
    const direction = to >= from ? 1 : -1;
    for (let index = from; direction === 1 ? index <= to : index >= to; index += direction) {
      if (isEnabled(index)) {
        return index;
      }
    }
    return -1;
  }

  function stepWithinColumn(start: number, direction: 1 | -1): number {
    const column = start % columns;
    const rowCount = Math.ceil((count - column) / columns);
    if (rowCount <= 0) {
      return isEnabled(start) ? start : -1;
    }
    let row = Math.floor(start / columns);
    for (let attempts = 0; attempts < rowCount; attempts += 1) {
      let nextRow = row + direction;
      if (nextRow < 0 || nextRow >= rowCount) {
        if (!wrap) {
          return isEnabled(start) ? start : findFirstEnabled();
        }
        nextRow = ((nextRow % rowCount) + rowCount) % rowCount;
      }
      const next = nextRow * columns + column;
      if (isEnabled(next)) {
        return next;
      }
      row = nextRow;
    }
    return isEnabled(start) ? start : -1;
  }

  let activeIndex =
    options.initialIndex !== undefined && isEnabled(options.initialIndex)
      ? options.initialIndex
      : findFirstEnabled();

  function setActiveIndex(index: number): number {
    if (isEnabled(index)) {
      activeIndex = index;
    }
    return activeIndex;
  }

  function move(
    key:
      | "ArrowRight"
      | "ArrowLeft"
      | "ArrowDown"
      | "ArrowUp"
      | "Home"
      | "End"
      | "PageUp"
      | "PageDown",
  ): number {
    if (count === 0) {
      activeIndex = -1;
      return activeIndex;
    }
    const base = activeIndex < 0 ? findFirstEnabled() : activeIndex;
    if (base < 0) {
      return -1;
    }

    switch (key) {
      case "Home": {
        activeIndex = findFirstEnabled();
        return activeIndex;
      }
      case "End": {
        activeIndex = findLastEnabled();
        return activeIndex;
      }
      case "PageUp": {
        // Paging never wraps: prefer the target, then anything further toward the start, then
        // the nearest enabled index back toward the current one.
        const target = Math.max(0, base - pageSize);
        const beyond = scanEnabled(target, 0);
        activeIndex = beyond >= 0 ? beyond : scanEnabled(target, base);
        return activeIndex;
      }
      case "PageDown": {
        const target = Math.min(count - 1, base + pageSize);
        const beyond = scanEnabled(target, count - 1);
        activeIndex = beyond >= 0 ? beyond : scanEnabled(target, base);
        return activeIndex;
      }
      case "ArrowRight": {
        if (orientation === "vertical") {
          return activeIndex;
        }
        activeIndex = stepBy(base, 1);
        return activeIndex;
      }
      case "ArrowLeft": {
        if (orientation === "vertical") {
          return activeIndex;
        }
        activeIndex = stepBy(base, -1);
        return activeIndex;
      }
      case "ArrowDown": {
        if (orientation === "horizontal") {
          return activeIndex;
        }
        activeIndex = orientation === "grid" ? stepWithinColumn(base, 1) : stepBy(base, 1);
        return activeIndex;
      }
      case "ArrowUp": {
        if (orientation === "horizontal") {
          return activeIndex;
        }
        activeIndex = orientation === "grid" ? stepWithinColumn(base, -1) : stepBy(base, -1);
        return activeIndex;
      }
    }
  }

  return {
    getActiveIndex: () => activeIndex,
    setActiveIndex,
    move,
    setDisabledIndices: (indices) => {
      disabled = new Set<number>(indices);
      if (!isEnabled(activeIndex)) {
        activeIndex = findFirstEnabled();
      }
    },
    setCount: (nextCount) => {
      count = Math.max(0, nextCount);
      if (!isEnabled(activeIndex)) {
        activeIndex = findFirstEnabled();
      }
    },
  };
}
