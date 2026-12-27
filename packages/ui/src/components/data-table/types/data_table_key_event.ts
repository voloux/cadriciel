export interface DataTableKeyEvent {
  readonly key: string;
  readonly code?: string | undefined;
  readonly altKey?: boolean | undefined;
  readonly shiftKey?: boolean | undefined;
  readonly ctrlKey?: boolean | undefined;
  readonly metaKey?: boolean | undefined;
  readonly preventDefault: () => void;
}
