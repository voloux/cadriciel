export interface ShortcutKeyEvent {
  readonly key: string;
  /** The place of the key on the keyboard, for layouts that cannot type the key of a shortcut. */
  readonly code?: string | undefined;
  readonly ctrlKey?: boolean | undefined;
  readonly metaKey?: boolean | undefined;
  readonly altKey?: boolean | undefined;
  readonly shiftKey?: boolean | undefined;
  readonly repeat?: boolean | undefined;
  readonly isComposing?: boolean | undefined;
  readonly keyCode?: number | undefined;
  readonly defaultPrevented?: boolean | undefined;
  readonly target?: unknown;
  /** The event of the browser. One that has been handled already is not handled again. */
  readonly nativeEvent?: unknown;
  readonly preventDefault?: (() => void) | undefined;
}
