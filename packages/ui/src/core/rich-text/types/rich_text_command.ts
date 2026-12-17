import type { RichTextBlockType } from "./rich_text_block_type.js";
import type { RichTextMark } from "./rich_text_mark.js";

/** Platform-independent editing commands issued by toolbars, menus, and shortcuts. */
export type RichTextCommand =
  | { readonly type: "toggleMark"; readonly mark: RichTextMark }
  | { readonly type: "toggleBlockType"; readonly blockType: RichTextBlockType }
  | { readonly type: "setBlockType"; readonly blockType: RichTextBlockType }
  | { readonly type: "indent" }
  | { readonly type: "outdent" }
  | { readonly type: "setLink"; readonly href: string | null; readonly text?: string | undefined }
  | { readonly type: "toggleTask"; readonly block: number }
  | { readonly type: "insertDivider" }
  | { readonly type: "insertText"; readonly text: string }
  | { readonly type: "clearFormatting" }
  | { readonly type: "undo" }
  | { readonly type: "redo" }
  | { readonly type: "selectAll" };
