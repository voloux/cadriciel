import type { TypeaheadController } from "../types/typeahead-controller.js";

export function createTypeaheadController(options: {
  readonly items: readonly string[];
  readonly timeoutMs?: number | undefined;
  readonly activeIndex?: number | undefined;
}): TypeaheadController {
  const timeoutMs = options.timeoutMs ?? 500;
  const normalizedItems = options.items.map((item) => item.trim().toLowerCase());
  let buffer = "";
  let lastTimestampMs = -Infinity;
  let lastMatchIndex = options.activeIndex ?? -1;

  function pushChar(char: string, timestampMs: number): number {
    if (char.length === 0) {
      return lastMatchIndex;
    }
    if (timestampMs - lastTimestampMs > timeoutMs) {
      buffer = "";
    }
    lastTimestampMs = timestampMs;
    buffer += char.toLowerCase();

    const total = normalizedItems.length;
    if (total === 0) {
      return -1;
    }

    const start = buffer.length === 1 && lastMatchIndex >= 0 ? (lastMatchIndex + 1) % total : 0;

    for (let offset = 0; offset < total; offset += 1) {
      const index = (start + offset) % total;
      const candidate = normalizedItems[index];
      if (candidate?.startsWith(buffer) ?? false) {
        lastMatchIndex = index;
        return index;
      }
    }

    // The same key pressed repeatedly ("s", "s", "s") cycles through the items starting with it
    const firstChar = buffer.charAt(0);
    if (buffer.length > 1 && buffer === firstChar.repeat(buffer.length)) {
      const cycleStart = lastMatchIndex >= 0 ? (lastMatchIndex + 1) % total : 0;
      for (let offset = 0; offset < total; offset += 1) {
        const index = (cycleStart + offset) % total;
        const candidate = normalizedItems[index];
        if (candidate?.startsWith(firstChar) ?? false) {
          lastMatchIndex = index;
          return index;
        }
      }
    }

    return -1;
  }

  return {
    pushChar,
    getBuffer: () => buffer,
    reset: () => {
      buffer = "";
      lastTimestampMs = -Infinity;
    },
  };
}
