import type { ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface CalendarHeaderButtonProps {
  readonly ariaLabel: string;
  readonly hitSlop?: number | undefined;
  readonly style: PrimitiveStyle;
  readonly testId?: string | undefined;
  /** Whether the button gives in, so that the ones beside it keep their size. */
  readonly canShrink?: boolean | undefined;
  readonly disabled: boolean;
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
