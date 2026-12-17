export interface PasswordInputState {
  readonly value: string;
  readonly controlled: boolean;
  readonly revealed: boolean;
  readonly focused: boolean;
  readonly hovered: boolean;
  readonly detectedCapsLock: boolean;
  readonly disabled: boolean;
  readonly readOnly: boolean;
  readonly invalid: boolean;
}
