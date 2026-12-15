import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface TopAppBarProps {
  readonly title: string | ReactNode;
  readonly subtitle?: string | ReactNode | undefined;
  readonly largeTitle?: boolean | undefined;
  readonly scrolled?: boolean | undefined;
  readonly onBack?: (() => void) | undefined;
  readonly backLabel?: string | undefined;
  readonly leading?: ReactNode | undefined;
  readonly actions?: ReactNode | undefined;
  readonly safeArea?: boolean | undefined;
  readonly sticky?: boolean | undefined;
  readonly dir?: "ltr" | "rtl" | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly ref?: Ref<unknown> | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
