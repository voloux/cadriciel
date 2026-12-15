import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceEmphasis } from "@voloux/ui/surface";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { ButtonSize } from "../../button/types/button-size.js";

export interface CopyButtonProps {
  readonly value: string | (() => string | Promise<string>);
  readonly cooldownMs?: number | undefined;
  readonly label?: string | undefined;
  readonly copiedLabel?: string | undefined;
  readonly errorLabel?: string | undefined;
  readonly size?: ButtonSize | undefined;
  readonly emphasis?: SurfaceEmphasis | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly disabled?: boolean | undefined;
  readonly onCopy?: ((copiedValue: string) => void) | undefined;
  readonly onError?: ((error: unknown) => void) | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
