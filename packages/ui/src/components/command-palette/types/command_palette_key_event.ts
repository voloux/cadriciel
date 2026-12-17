export interface CommandPaletteKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
}
