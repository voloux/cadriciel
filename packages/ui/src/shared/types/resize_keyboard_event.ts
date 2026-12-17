export interface ResizeKeyboardEvent {
  readonly key: string;
  readonly shiftKey?: boolean | undefined;
  readonly altKey?: boolean | undefined;
  readonly preventDefault?: (() => void) | undefined;
}
