import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";

export interface TextPrimitiveProps {
  readonly as?:
    | "span"
    | "p"
    | "label"
    | "h1"
    | "h2"
    | "h3"
    | "h4"
    | "h5"
    | "h6"
    | "code"
    | "mark"
    | "kbd"
    | "cite"
    | "strong"
    | "em"
    | undefined;
  readonly ref?: Ref<unknown> | undefined;
  readonly htmlFor?: string | undefined;
  /**
   * Writing direction of this text alone. `"ltr"` keeps codes, phone numbers, and shortcuts in
   * order on right-to-left pages; `"auto"` follows the first letter of the text.
   */
  readonly dir?: "ltr" | "rtl" | "auto" | undefined;
  readonly numberOfLines?: number | undefined;
  readonly selectable?: boolean | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly id?: string | undefined;
  readonly className?: string | undefined;
  readonly dataAttributes?: Readonly<Record<string, string | undefined>> | undefined;
  readonly translate?: "yes" | "no" | undefined;
  readonly role?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly testId?: string | undefined;
  readonly children?: ReactNode | undefined;
}
