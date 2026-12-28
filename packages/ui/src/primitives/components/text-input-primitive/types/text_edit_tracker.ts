export interface TextEditTracker {
  /** The text to show in the field. */
  readonly shownValue: string | undefined;
  readonly trackEdit: () => void;
  readonly startComposition: () => void;
  readonly endComposition: () => void;
}
