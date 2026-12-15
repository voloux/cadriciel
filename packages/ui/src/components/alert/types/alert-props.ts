import type { ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceEmphasis } from "@voloux/ui/surface";
import type { SemanticTone } from "@voloux/ui/tokens";

export interface AlertProps {
  readonly title: string;
  readonly description?: string | undefined;
  readonly details?: ReactNode | undefined;
  readonly detailsLabel?: string | undefined;
  readonly defaultDetailsOpen?: boolean | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly emphasis?: SurfaceEmphasis | undefined;
  readonly action?: ReactNode | undefined;
  readonly dismissible?: boolean | undefined;
  readonly onDismiss?: (() => void) | undefined;
  readonly icon?: ReactNode | undefined;
  readonly role?: "alert" | "status" | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
