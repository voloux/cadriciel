export interface MarkdownInlineSegment {
  readonly id: string;
  readonly kind: "text" | "bold" | "italic" | "code";
  readonly text: string;
}
