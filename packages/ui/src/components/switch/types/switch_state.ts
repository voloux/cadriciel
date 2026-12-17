export interface SwitchState {
  readonly checked: boolean;
  readonly disabled: boolean;
  readonly loading: boolean;
  readonly hovered: boolean;
  readonly pressed: boolean;
  readonly focused: boolean;
  readonly dragProgress: number | null;
}
