export interface PinPadState {
  readonly value: string;
  readonly controlled: boolean;
  readonly length: number;
  readonly disabled: boolean;
  readonly invalid: boolean;
  readonly hoveredKey: string | null;
  readonly pressedKey: string | null;
  readonly focusedKey: string | null;
}
