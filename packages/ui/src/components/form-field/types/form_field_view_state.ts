export interface FormFieldViewState {
  readonly fieldId: string;
  readonly hasLabel: boolean;
  readonly hasHint: boolean;
  readonly hasError: boolean;
  readonly hasCounter: boolean;
  readonly required: boolean;
  readonly disabled: boolean;
  readonly characterCount: number;
  readonly maxCharacters: number | undefined;
  readonly labelId: string | undefined;
  readonly hintId: string | undefined;
  readonly errorId: string | undefined;
  readonly describedBy: string | undefined;
}
