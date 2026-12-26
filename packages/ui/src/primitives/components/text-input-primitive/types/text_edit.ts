/** What people have typed last into a field whose text comes from the app. */
export interface TextEdit {
  readonly text: string;
  /** Where the cursor is in `text`, or `null` for fields that do not tell it, such as `email`. */
  readonly caret: number | null;
  /** Whether an input method, or the keyboard of a phone, is still working on the text. */
  readonly isComposing: boolean;
  /** The text that the app has answered with. */
  readonly answer?: string | undefined;
}
