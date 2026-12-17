export interface NumberInputState {
  readonly value: number;
  readonly controlled: boolean;
  readonly draftText: string | undefined;
  readonly focused: boolean;
  readonly hovered: boolean;
  readonly disabled: boolean;
  readonly readOnly: boolean;
  readonly invalid: boolean;
  readonly min: number | undefined;
  readonly max: number | undefined;
  readonly step: number;
  readonly precision: number | undefined;
}
