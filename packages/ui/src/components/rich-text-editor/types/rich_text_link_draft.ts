/** The link popover's in-progress values. */
export interface RichTextLinkDraft {
  readonly href: string;
  /** Link text, only collected when inserting a new link at a collapsed caret. */
  readonly text: string;
  readonly needsText: boolean;
  /** Whether the draft edits an existing link (enables Remove). */
  readonly editing: boolean;
}
