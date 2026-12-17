export interface UndoRedoState<T> {
  readonly present: T;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly pastLength: number;
  readonly futureLength: number;
}
