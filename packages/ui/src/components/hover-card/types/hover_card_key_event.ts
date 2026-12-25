export interface HoverCardKeyEvent {
  readonly key: string;
  readonly defaultPrevented?: boolean | undefined;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}
