export interface KanbanKeyEvent {
  readonly key: string;
  readonly altKey?: boolean | undefined;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}
