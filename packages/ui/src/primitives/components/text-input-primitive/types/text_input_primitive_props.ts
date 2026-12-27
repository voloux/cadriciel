import type { Ref } from "react";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { TextInputKeyEvent } from "./text_input_key_event.js";

export interface TextInputPrimitiveProps {
  readonly ref?: Ref<unknown> | undefined;
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  readonly placeholder?: string | undefined;
  /** Writing direction of the text, such as `"ltr"` for a phone number on a right-to-left page. */
  readonly dir?: "ltr" | "rtl" | "auto" | undefined;
  readonly disabled?: boolean | undefined;
  readonly readOnly?: boolean | undefined;
  readonly multiline?: boolean | undefined;
  /** The height of a multiline box in lines of text. */
  readonly rows?: number | undefined;
  /** Makes a multiline box as tall as its text, between `minHeight` and `maxHeight`. */
  readonly autoGrow?: boolean | undefined;
  readonly secureTextEntry?: boolean | undefined;
  readonly inputType?:
    | "text"
    | "email"
    | "password"
    | "search"
    | "tel"
    | "url"
    | "number"
    | undefined;
  readonly inputMode?:
    | "none"
    | "text"
    | "tel"
    | "url"
    | "email"
    | "numeric"
    | "decimal"
    | "search"
    | undefined;
  readonly autoComplete?: string | undefined;
  readonly maxLength?: number | undefined;
  readonly minLength?: number | undefined;
  readonly required?: boolean | undefined;
  readonly pattern?: string | undefined;
  readonly min?: number | string | undefined;
  readonly max?: number | string | undefined;
  readonly step?: number | string | undefined;
  readonly name?: string | undefined;
  readonly id?: string | undefined;
  readonly className?: string | undefined;
  readonly dataAttributes?: Readonly<Record<string, string | undefined>> | undefined;
  readonly translate?: "yes" | "no" | undefined;
  readonly role?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly ariaLabelledBy?: string | undefined;
  readonly ariaInvalid?: boolean | undefined;
  readonly ariaRequired?: boolean | undefined;
  readonly ariaDescribedBy?: string | undefined;
  readonly ariaErrorMessage?: string | undefined;
  readonly ariaControls?: string | undefined;
  readonly ariaActiveDescendant?: string | undefined;
  readonly ariaExpanded?: boolean | undefined;
  readonly ariaHasPopup?: boolean | "menu" | "listbox" | "tree" | "grid" | "dialog" | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly onChangeText?: ((value: string) => void) | undefined;
  readonly onFocus?: (() => void) | undefined;
  readonly onBlur?: (() => void) | undefined;
  readonly onKeyDown?: ((event: TextInputKeyEvent) => void) | undefined;
  readonly onPaste?:
    | ((event: { readonly pastedText: string; readonly preventDefault: () => void }) => void)
    | undefined;
  readonly onCompositionStart?: (() => void) | undefined;
  readonly onCompositionEnd?: ((data: string) => void) | undefined;
  readonly onInvalid?: ((validationMessage: string) => void) | undefined;
  readonly onSubmit?: ((value: string) => void) | undefined;
}
