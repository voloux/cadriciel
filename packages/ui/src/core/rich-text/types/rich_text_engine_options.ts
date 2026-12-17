import type { RichTextInputMode } from "./rich_text_input_mode.js";

export interface RichTextEngineOptions {
  readonly mode: RichTextInputMode;
  readonly value?: string | undefined;
  readonly maxLength?: number | undefined;
  readonly onChange?: ((markdown: string) => void) | undefined;
}
