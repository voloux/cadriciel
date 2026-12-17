export interface UndoRedoOptions<T> {
  readonly initial: T;
  readonly maxDepth?: number | undefined;
}
