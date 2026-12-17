import type { RichTextInputKeyEvent } from "./rich_text_input_key_event.js";

export interface RichTextDomInputCallbacks {
  readonly onKeyDown?: ((event: RichTextInputKeyEvent) => boolean) | undefined;
  readonly onLinkActivate?: ((href: string) => void) | undefined;
  readonly flush?: ((callback: () => void) => void) | undefined;
}
