export interface StreamingBuffer {
  readonly append: (chunk: string) => void;
  readonly flush: (maxChars?: number) => string;
  readonly flushAll: () => string;
  readonly getCommitted: () => string;
  readonly getPendingLength: () => number;
  readonly isComplete: () => boolean;
  readonly markComplete: () => void;
  readonly reset: () => void;
}
