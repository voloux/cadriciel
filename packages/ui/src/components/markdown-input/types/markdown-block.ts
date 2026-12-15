export interface MarkdownBlock {
  readonly id: string;
  readonly kind: "heading" | "paragraph" | "list-item" | "blockquote" | "code-block";
  readonly level?: number | undefined;
  readonly text: string;
}
