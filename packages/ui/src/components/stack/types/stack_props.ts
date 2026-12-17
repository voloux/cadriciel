import type { ReactNode, Ref } from "react";

import type { BoxProps, PrimitiveStyle } from "@voloux/ui/primitives";

export interface StackProps {
  readonly direction?: "vertical" | "horizontal" | undefined;
  readonly gap?: number | string | undefined;
  readonly align?: "start" | "center" | "end" | "stretch" | "baseline" | undefined;
  readonly justify?: "start" | "center" | "end" | "between" | "around" | "evenly" | undefined;
  readonly wrap?: boolean | undefined;
  readonly reverse?: boolean | undefined;
  readonly divider?: ReactNode | undefined;
  readonly dir?: "ltr" | "rtl" | "auto" | undefined;
  readonly as?: BoxProps["as"];
  readonly role?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
  readonly children?: ReactNode | undefined;
}
