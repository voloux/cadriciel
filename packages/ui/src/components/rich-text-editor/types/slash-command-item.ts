import type { RichTextFormat } from "./rich-text-format.js";

export interface SlashCommandItem {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly format: RichTextFormat;
}
