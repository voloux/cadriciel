import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";
import type { SurfaceEmphasis, SurfaceTier } from "@voloux/surface";
import type { SemanticTone } from "@voloux/tokens";

export interface CardProps {
  readonly as?: "div" | "article" | "section" | "aside" | undefined;
  readonly media?: ReactNode | undefined;
  readonly header?: ReactNode | undefined;
  readonly footer?: ReactNode | undefined;
  readonly children?: ReactNode | undefined;
  readonly interactive?: boolean | undefined;
  readonly selected?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly onPress?: (() => void) | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly emphasis?: SurfaceEmphasis | undefined;
  readonly tier?: SurfaceTier | undefined;
  readonly tilt?: boolean | undefined;
  readonly sheen?: boolean | undefined;
  readonly padding?: number | undefined;
  readonly radius?: number | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
