export interface SchemaRefinement {
  readonly predicate: (value: unknown) => boolean;
  readonly message?: string;
  readonly code?: string;
  readonly runOnUndefined?: boolean;
  readonly runOnNull?: boolean;
}
