import type { RichTextSourceSelection } from "@voloux/ui/core";

import type { RichTextInputKeyEvent } from "../types/rich_text_input_key_event.js";

/** Platform-neutral helpers shared by the web and native rich text surfaces. */
export class RichTextInputPrimitiveController {
  static readonly BULLET_GLYPHS: readonly string[] = ["•", "◦", "▪"];

  static preventDefault(event: { readonly preventDefault: () => void }): void {
    event.preventDefault();
  }

  static toKeyEvent(event: {
    readonly key: string;
    readonly code?: string | undefined;
    readonly shiftKey: boolean;
    readonly metaKey: boolean;
    readonly ctrlKey: boolean;
    readonly altKey: boolean;
    readonly repeat?: boolean | undefined;
  }): RichTextInputKeyEvent {
    return {
      key: event.key,
      code: event.code ?? "",
      shiftKey: event.shiftKey,
      metaKey: event.metaKey,
      ctrlKey: event.ctrlKey,
      altKey: event.altKey,
      repeat: event.repeat === true,
    };
  }

  /**
   * Estimates the caret after a native text change by diffing the old and new text: the caret lands
   * at the end of the inserted run. React Native reports text before selection, so this keeps list
   * continuation and toolbar state accurate between the two events.
   */
  static caretAfterChange(
    previous: string,
    next: string,
    selection: RichTextSourceSelection,
  ): RichTextSourceSelection {
    let prefix = 0;
    const maxPrefix = Math.min(previous.length, next.length);
    while (prefix < maxPrefix && previous.charCodeAt(prefix) === next.charCodeAt(prefix)) {
      prefix += 1;
    }
    let suffix = 0;
    const maxSuffix = Math.min(previous.length, next.length) - prefix;
    while (
      suffix < maxSuffix &&
      previous.charCodeAt(previous.length - 1 - suffix) ===
        next.charCodeAt(next.length - 1 - suffix)
    ) {
      suffix += 1;
    }
    const caret = next.length - suffix;
    if (previous === next) {
      return selection;
    }
    return { start: caret, end: caret };
  }

  static bulletGlyph(indent: number): string {
    const glyphs = RichTextInputPrimitiveController.BULLET_GLYPHS;
    return glyphs[indent % glyphs.length] ?? "•";
  }
}
