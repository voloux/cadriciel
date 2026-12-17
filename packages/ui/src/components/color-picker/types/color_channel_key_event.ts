export interface ColorChannelKeyEvent {
  readonly key: string;
  readonly shiftKey?: boolean | undefined;
  readonly preventDefault: () => void;
}
