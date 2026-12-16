import type { StreamingBuffer } from "../types/streaming-buffer.js";

// UTF-16 high (leading) surrogate range, U+D800..U+DBFF
const HIGH_SURROGATE_MIN = 55_296;
const HIGH_SURROGATE_MAX = 56_319;

export function createStreamingBuffer(options?: {
  readonly defaultFlushSize?: number | undefined;
}): StreamingBuffer {
  const defaultFlushSize = Math.max(1, Math.floor(options?.defaultFlushSize ?? 16));
  let committed = "";
  let pending = "";
  let complete = false;

  function append(chunk: string): void {
    if (chunk.length > 0) {
      pending += chunk;
    }
  }

  function flush(maxChars?: number): string {
    const count = Math.max(1, Math.floor(maxChars ?? defaultFlushSize));
    if (pending.length === 0) {
      return committed;
    }
    let take = Math.min(pending.length, count);
    // Never cut between the two halves of a surrogate pair (emoji, astral CJK)
    const lastUnit = pending.charCodeAt(take - 1);
    if (take < pending.length && lastUnit >= HIGH_SURROGATE_MIN && lastUnit <= HIGH_SURROGATE_MAX) {
      take += 1;
    }
    committed += pending.slice(0, take);
    pending = pending.slice(take);
    return committed;
  }

  function flushAll(): string {
    if (pending.length > 0) {
      committed += pending;
      pending = "";
    }
    return committed;
  }

  return {
    append,
    flush,
    flushAll,
    getCommitted: () => committed,
    getPendingLength: () => pending.length,
    isComplete: () => complete,
    markComplete: () => {
      complete = true;
    },
    reset: () => {
      committed = "";
      pending = "";
      complete = false;
    },
  };
}
