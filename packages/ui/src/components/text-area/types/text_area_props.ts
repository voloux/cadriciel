import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceEmphasis } from "@voloux/ui/surface";

export interface TextAreaProps {
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  readonly onChange?: ((value: string) => void) | undefined;
  readonly onSubmitShortcut?: ((value: string) => void) | undefined;
  readonly onFocus?: (() => void) | undefined;
  readonly onBlur?: (() => void) | undefined;
  readonly label?: string | undefined;
  readonly placeholder?: string | undefined;
  readonly rows?: number | undefined;
  readonly maxRows?: number | undefined;
  readonly autoGrow?: boolean | undefined;
  readonly resizable?: "none" | "vertical" | "both" | undefined;
  readonly maxLength?: number | undefined;
  /** Which letters an on-screen keyboard writes as capitals by itself. */
  readonly autoCapitalize?: "none" | "sentences" | "words" | "characters" | undefined;
  /** Whether a keyboard may replace a word that it takes for a typing error. */
  readonly autoCorrect?: boolean | undefined;
  /** Whether unknown words are marked. Some browsers send the text to a service for that. */
  readonly spellCheck?: boolean | undefined;
  readonly countMode?: "characters" | "words" | "both" | undefined;
  readonly invalid?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly readOnly?: boolean | undefined;
  readonly required?: boolean | undefined;
  readonly emphasis?: SurfaceEmphasis | undefined;
  readonly shape?: "rounded" | "pill" | "sharp" | undefined;
  readonly name?: string | undefined;
  readonly id?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly ariaDescribedBy?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
