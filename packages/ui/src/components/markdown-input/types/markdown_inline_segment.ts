/** A part of a line that looks the same from its start to its end. */
export interface MarkdownInlineSegment {
  readonly id: string;
  readonly text: string;
  readonly isBold: boolean;
  readonly isItalic: boolean;
  readonly isCode: boolean;
}
