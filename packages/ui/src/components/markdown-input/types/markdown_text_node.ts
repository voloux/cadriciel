/** What a text field tells about its cursor. React Native does not tell it. */
export interface MarkdownTextNode {
  readonly selectionStart: number | null;
  readonly selectionEnd: number | null;
  readonly setSelectionRange?: (start: number, end: number) => void;
}
