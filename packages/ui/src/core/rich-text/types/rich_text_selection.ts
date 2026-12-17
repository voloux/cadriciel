import type { RichTextPosition } from "./rich_text_position.js";

export interface RichTextSelection {
  readonly anchor: RichTextPosition;
  readonly focus: RichTextPosition;
}
