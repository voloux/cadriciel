import type { RichTextDocument } from "./rich_text_document.js";

/** Clipboard content already converted to a fragment by the platform layer. */
export interface RichTextPastePayload {
  readonly fragment: RichTextDocument;
  /** Plain-text form, used when the fragment must be truncated to honor `maxLength`. */
  readonly plainText: string;
}
