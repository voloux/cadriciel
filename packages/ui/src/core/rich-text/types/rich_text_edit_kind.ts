/** Categorizes edits so consecutive typing or deleting coalesces into one undo step. */
export type RichTextEditKind = "insert" | "delete" | "other";
