import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "./primitive-style.js";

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
  readonly numberOfLines?: number | undefined;
  readonly selectable?: boolean | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly id?: string | undefined;
  readonly role?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly testId?: string | undefined;
  readonly children?: ReactNode | undefined;
}
