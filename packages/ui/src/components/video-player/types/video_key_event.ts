export interface VideoKeyEvent {
  readonly key: string;
  readonly code?: string | undefined;
  readonly defaultPrevented?: boolean | undefined;
  readonly metaKey?: boolean | undefined;
  readonly ctrlKey?: boolean | undefined;
  readonly altKey?: boolean | undefined;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}
