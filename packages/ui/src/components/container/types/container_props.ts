import type { ReactNode, Ref } from "react";

import type { BoxProps, PrimitiveStyle } from "@voloux/ui/primitives";

export interface ContainerProps {
  readonly maxWidth?: "sm" | "md" | "lg" | "xl" | "xxl" | "full" | undefined;
  readonly padding?: number | string | undefined;
  readonly centered?: boolean | undefined;
  readonly safeArea?: boolean | undefined;
  readonly containerQuery?: boolean | undefined;
  readonly containerName?: string | undefined;
  readonly as?: BoxProps["as"];
  readonly role?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
  readonly children?: ReactNode | undefined;
}
