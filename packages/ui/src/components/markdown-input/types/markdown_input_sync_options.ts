import type { MarkdownInputMode } from "./markdown_input_mode.js";

export interface MarkdownInputSyncOptions {
  readonly controlledValue: boolean;
  readonly value?: string | undefined;
  readonly controlledMode: boolean;
  readonly mode?: MarkdownInputMode | undefined;
  readonly disabled: boolean;
  readonly readOnly: boolean;
  readonly invalid: boolean;
  readonly maxLength?: number | undefined;
  readonly onChange?: ((value: string) => void) | undefined;
  readonly onModeChange?: ((mode: MarkdownInputMode) => void) | undefined;
}
