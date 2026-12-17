import type { RichTextPosition } from "./rich_text_position.js";

/** An ordered selection where `start` never comes after `end`. */
export interface RichTextRange {
  readonly start: RichTextPosition;
  readonly end: RichTextPosition;
}
