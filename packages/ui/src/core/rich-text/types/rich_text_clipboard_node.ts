/**
 * The structural subset of a DOM node that the clipboard parser reads. Keeping the parser on this
 * shape lets it stay free of browser globals and run identically in tests.
 */
export interface RichTextClipboardNode {
  readonly nodeType: number;
  readonly nodeName: string;
  readonly nodeValue: string | null;
  readonly childNodes: Iterable<RichTextClipboardNode> & ArrayLike<RichTextClipboardNode>;
  readonly getAttribute?: ((name: string) => string | null) | undefined;
}
