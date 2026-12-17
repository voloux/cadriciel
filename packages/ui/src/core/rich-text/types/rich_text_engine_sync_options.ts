export interface RichTextEngineSyncOptions {
  readonly controlled: boolean;
  readonly value?: string | undefined;
  readonly disabled: boolean;
  readonly readOnly: boolean;
  readonly maxLength?: number | undefined;
  readonly onChange?: ((markdown: string) => void) | undefined;
}
