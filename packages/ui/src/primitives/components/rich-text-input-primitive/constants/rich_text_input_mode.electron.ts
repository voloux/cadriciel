import type { RichTextInputMode } from "@voloux/ui/core";

/** Electron renderers share the web WYSIWYG `contentEditable` document surface. */
export const richTextInputMode: RichTextInputMode = "document";
