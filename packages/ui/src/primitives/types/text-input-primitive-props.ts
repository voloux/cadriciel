import type { Ref } from "react";

import type { PrimitiveStyle } from "./primitive-style.js";

interface TextInputKeyEvent {
  readonly key: string;
  readonly code: string;
  readonly shiftKey: boolean;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly altKey: boolean;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

export interface TextInputPrimitiveProps {
  readonly ref?: Ref<unknown> | undefined;
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  readonly placeholder?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly readOnly?: boolean | undefined;
  readonly multiline?: boolean | undefined;
  readonly rows?: number | undefined;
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
  readonly name?: string | undefined;
  readonly id?: string | undefined;
  readonly role?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly ariaLabelledBy?: string | undefined;
  readonly ariaInvalid?: boolean | undefined;
  readonly ariaRequired?: boolean | undefined;
  readonly ariaDescribedBy?: string | undefined;
  readonly ariaControls?: string | undefined;
  readonly ariaActiveDescendant?: string | undefined;
  readonly ariaExpanded?: boolean | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly onChangeText?: ((value: string) => void) | undefined;
  readonly onFocus?: (() => void) | undefined;
  readonly onBlur?: (() => void) | undefined;
  readonly onKeyDown?: ((event: TextInputKeyEvent) => void) | undefined;
  readonly onSubmit?: ((value: string) => void) | undefined;
}
