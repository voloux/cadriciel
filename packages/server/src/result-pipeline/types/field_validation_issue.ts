export interface FieldValidationIssue {
  readonly path: string;
  readonly code: string;
  readonly message: string;
}
