import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

export interface StatCardProps {
  readonly label: string;
  readonly value: string | number;
  readonly delta?: string | undefined;
  readonly baseline?: string | undefined;
  readonly deltaTone?: SemanticTone | undefined;
  readonly sparklineData?: readonly number[] | undefined;
  readonly sparklineLabel?: string | undefined;
  readonly tilt?: boolean | undefined;
  readonly onPress?: (() => void) | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
