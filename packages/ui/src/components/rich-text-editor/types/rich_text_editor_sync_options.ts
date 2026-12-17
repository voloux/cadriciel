export interface RichTextEditorSyncOptions {
  readonly controlled: boolean;
  readonly value?: string | undefined;
  readonly disabled: boolean;
  readonly readOnly: boolean;
  readonly invalid: boolean;
  readonly maxLength?: number | undefined;
  readonly onChange?: ((value: string) => void) | undefined;
}
