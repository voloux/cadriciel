export interface PopoverKeyEvent {
  readonly key: string;
  readonly shiftKey?: boolean | undefined;
  readonly defaultPrevented?: boolean | undefined;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}
