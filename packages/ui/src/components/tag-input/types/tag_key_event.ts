export interface TagKeyEvent {
  readonly key: string;
  readonly altKey?: boolean | undefined;
  readonly isComposing?: boolean | undefined;
  readonly preventDefault: () => void;
}
