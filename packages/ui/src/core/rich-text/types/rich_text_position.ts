/** A caret location: the block index and the UTF-16 offset into that block's text. */
export interface RichTextPosition {
  readonly block: number;
  readonly offset: number;
}
