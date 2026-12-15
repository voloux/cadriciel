export interface UndoRedoHistory<T> {
  readonly getPresent: () => T;
  readonly canUndo: () => boolean;
  readonly canRedo: () => boolean;
  readonly push: (next: T) => T;
  readonly undo: () => T;
  readonly redo: () => T;
  readonly clear: (present?: T) => void;
}
