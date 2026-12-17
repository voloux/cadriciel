export interface DataTableKeyEvent {
  readonly key: string;
  readonly altKey?: boolean | undefined;
  readonly shiftKey?: boolean | undefined;
  readonly preventDefault: () => void;
}
