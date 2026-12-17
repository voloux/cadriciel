import type { MarkdownInputMode } from "./markdown_input_mode.js";

export interface MarkdownInputState {
  readonly value: string;
  readonly controlledValue: boolean;
  readonly mode: MarkdownInputMode;
  readonly controlledMode: boolean;
  readonly focused: boolean;
  readonly disabled: boolean;
  readonly readOnly: boolean;
  readonly invalid: boolean;
  readonly maxLength: number | undefined;
}
