import type { StreamingBuffer } from "../types/streaming-buffer.js";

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
    const take = Math.min(pending.length, count);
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
