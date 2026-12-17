import type { Ref } from "react";

import type { RichTextEngineController } from "@voloux/ui/core";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { RichTextInputHandle } from "./rich_text_input_handle.js";
import type { RichTextInputKeyEvent } from "./rich_text_input_key_event.js";
import type { RichTextInputTheme } from "./rich_text_input_theme.js";

export interface RichTextInputPrimitiveProps {
  readonly controller: RichTextEngineController;
  readonly theme: RichTextInputTheme;
  readonly handleRef?: Ref<RichTextInputHandle> | undefined;
  readonly id?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly ariaDescribedBy?: string | undefined;
  readonly ariaInvalid?: boolean | undefined;
  readonly ariaRequired?: boolean | undefined;
  readonly ariaControls?: string | undefined;
  readonly ariaActiveDescendant?: string | undefined;
  readonly placeholder?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly readOnly?: boolean | undefined;
  readonly autoFocus?: boolean | undefined;
  readonly spellCheck?: boolean | undefined;
  readonly minHeight?: number | undefined;
  readonly maxHeight?: number | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  /** Return `true` to mark the key as handled (its default action is then prevented). */
  readonly onKeyDown?: ((event: RichTextInputKeyEvent) => boolean) | undefined;
  readonly onFocus?: (() => void) | undefined;
  readonly onBlur?: (() => void) | undefined;
  /** Opens a link the user activated with Mod+click (defaults to a new browser tab on web). */
  readonly onLinkActivate?: ((href: string) => void) | undefined;
}
