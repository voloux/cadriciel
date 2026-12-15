import type { PrimitiveStyle } from "@voloux/primitives";
import type { SemanticTone } from "@voloux/tokens";

export interface ProgressBarProps {
  readonly value?: number | undefined;
  readonly bufferValue?: number | undefined;
  readonly indeterminate?: boolean | undefined;
  readonly segments?: number | undefined;
  readonly showLabel?: boolean | undefined;
  readonly label?: string | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly size?: "sm" | "md" | "lg" | undefined;
  readonly ariaLabel?: string | undefined;
  readonly ariaValueText?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
