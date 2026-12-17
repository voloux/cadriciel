export interface TabsKeyEvent {
  readonly key: string;
  readonly altKey?: boolean | undefined;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}
