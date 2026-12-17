/** An open list nesting level while parsing Markdown (its marker column and content column). */
export interface RichTextMarkdownListLevel {
  readonly leading: number;
  readonly contentColumn: number;
}
