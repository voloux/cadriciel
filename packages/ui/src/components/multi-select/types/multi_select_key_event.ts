export interface MultiSelectKeyEvent {
  readonly key: string;
  readonly ctrlKey?: boolean | undefined;
  readonly metaKey?: boolean | undefined;
  readonly altKey?: boolean | undefined;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}
