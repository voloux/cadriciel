import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceEmphasis } from "@voloux/ui/surface";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { ButtonSize } from "../../button/types/button-size.js";
import type { HoldProgressStyle } from "./hold-progress-style.js";

export interface HoldToConfirmButtonProps {
  readonly durationMs?: number | undefined;
  readonly progressStyle?: HoldProgressStyle | undefined;
  readonly onConfirm: () => void;
  readonly onCancel?: (() => void) | undefined;
  readonly onProgressChange?: ((progress: number) => void) | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly emphasis?: SurfaceEmphasis | undefined;
  readonly size?: ButtonSize | undefined;
  readonly disabled?: boolean | undefined;
  readonly confirmedLabel?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
  readonly children?: ReactNode | undefined;
}
