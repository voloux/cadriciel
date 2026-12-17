import type { RichTextInputMode } from "@voloux/ui/core";

export interface RichTextEditorOptions {
  readonly mode: RichTextInputMode;
  readonly value?: string | undefined;
  readonly maxLength?: number | undefined;
  readonly onChange?: ((value: string) => void) | undefined;
}
