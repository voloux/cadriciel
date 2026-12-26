export interface PressablePrimitiveState {
  readonly isPressed: boolean;
  readonly longPressFired: boolean;
  /** Whether the control has the focus and is used without a pointer. */
  readonly hasKeyboardFocus: boolean;
}
