import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { RichTextToolbarVariant } from "./rich_text_toolbar_variant.js";
import type { SlashCommandItem } from "./slash_command_item.js";

export interface RichTextEditorProps {
  /** Controlled Markdown value. */
  readonly value?: string | undefined;
  /** Initial Markdown value for uncontrolled use. */
  readonly defaultValue?: string | undefined;
  /** Receives the document serialized as Markdown after every change. */
  readonly onChange?: ((value: string) => void) | undefined;
  readonly placeholder?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly readOnly?: boolean | undefined;
  readonly invalid?: boolean | undefined;
  /** Minimum visible height, in text rows. */
  readonly minRows?: number | undefined;
  /** Maximum visible height, in text rows, before the content scrolls. */
  readonly maxRows?: number | undefined;
  /** Maximum number of characters (graphemes, excluding line breaks). */
  readonly maxLength?: number | undefined;
  /** Shows the word and character count footer. */
  readonly showCount?: boolean | undefined;
  /** Toolbar density; `none` hides it while keeping keyboard shortcuts. */
  readonly toolbar?: RichTextToolbarVariant | undefined;
  /** Commands offered after typing `/`; pass `false` to disable the slash menu. */
  readonly slashCommands?: readonly SlashCommandItem[] | false | undefined;
  readonly autoFocus?: boolean | undefined;
  readonly spellCheck?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly onFocus?: (() => void) | undefined;
  readonly onBlur?: (() => void) | undefined;
  /**
   * Opens links activated with Mod+click (defaults to a new tab, or the system browser in
   * Electron).
   */
  readonly onLinkActivate?: ((href: string) => void) | undefined;
}
