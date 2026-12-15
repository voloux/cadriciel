import type { ReactNode, Ref } from "react";

import type { BoxProps, PrimitiveStyle } from "@voloux/ui/primitives";

export interface GridProps {
  readonly columns?: number | string | undefined;
  readonly minColumnWidth?: number | string | undefined;
  readonly gap?: number | string | undefined;
  readonly rowGap?: number | string | undefined;
  readonly columnGap?: number | string | undefined;
  readonly align?: "start" | "center" | "end" | "stretch" | "baseline" | undefined;
  readonly justify?: "start" | "center" | "end" | "stretch" | undefined;
  readonly autoFlow?: "row" | "column" | "dense" | "row dense" | "column dense" | undefined;
  readonly as?: BoxProps["as"];
  readonly role?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
  readonly children?: ReactNode | undefined;
}
