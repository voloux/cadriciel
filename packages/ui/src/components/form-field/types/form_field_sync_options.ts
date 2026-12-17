export interface FormFieldSyncOptions {
  readonly fieldId: string;
  readonly label?: string | undefined;
  readonly hint?: string | undefined;
  readonly error?: string | undefined;
  readonly required?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly characterCount?: number | undefined;
  readonly maxCharacters?: number | undefined;
}
