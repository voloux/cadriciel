import type { ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface DateRangeHeaderButtonProps {
  readonly ariaLabel: string;
  readonly hitSlop?: number | undefined;
  readonly disabled: boolean;
  readonly style: PrimitiveStyle;
  readonly testId?: string | undefined;
  readonly pressScale: number;
  readonly pressOpacity: number;
  readonly reducedMotion: boolean;
  readonly onBlur: () => void;
  readonly onFocus: () => void;
  readonly onHoverIn: () => void;
  readonly onHoverOut: () => void;
  readonly onPress: () => void;
  readonly children: ReactNode;
}
