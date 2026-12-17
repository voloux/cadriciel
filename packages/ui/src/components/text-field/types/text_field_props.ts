import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceEmphasis } from "@voloux/ui/surface";

import type { TextFieldSize } from "./text_field_size.js";

export interface TextFieldProps {
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  readonly onChange?: ((value: string) => void) | undefined;
  readonly onClear?: (() => void) | undefined;
  readonly onSubmit?: ((value: string) => void) | undefined;
  readonly onFocus?: (() => void) | undefined;
  readonly onBlur?: (() => void) | undefined;
  readonly label?: string | undefined;
  readonly labelMode?: "static" | "floating" | undefined;
  readonly placeholder?: string | undefined;
  readonly prefix?: ReactNode | undefined;
  readonly suffix?: ReactNode | undefined;
  readonly clearable?: boolean | undefined;
  readonly clearLabel?: string | undefined;
  readonly maxLength?: number | undefined;
  readonly showCharacterCount?: boolean | undefined;
  readonly invalid?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly readOnly?: boolean | undefined;
  readonly required?: boolean | undefined;
  readonly emphasis?: SurfaceEmphasis | undefined;
  readonly shape?: "rounded" | "pill" | "sharp" | undefined;
  readonly borderless?: boolean | undefined;
  readonly fill?: "recessed" | "surface" | undefined;
  readonly size?: TextFieldSize | undefined;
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
  readonly name?: string | undefined;
  readonly id?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly ariaDescribedBy?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
